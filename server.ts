import express, { NextFunction, Request, Response } from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs/promises";
import path from "path";
import dotenv from "dotenv";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { initMySQLDB, pool } from "./db";

dotenv.config();

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "";
app.use(express.json());

// --- Rate Limiting ---
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // Limit each IP to 200 requests per `window`
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api", globalLimiter);

const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // Limit each IP to 20 auth requests per hour
  message: "Too many accounts created or login attempts from this IP, please try again after an hour",
});
app.use("/api/auth", authLimiter);

const chatLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, 
  max: 15, // Limit each IP to 15 chat messages per 5 mins
  message: "Too many AI requests from this IP, please try again after a few minutes",
});
app.use("/api/chat", chatLimiter);

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1/chat/completions";
const AI_REQUEST_TIMEOUT_MS = 4000;
const AI_FALLBACK_STAGGER_MS = 500;
const AI_CHAT_TRANSACTION_LIMIT = 12;

const AI_FALLBACK_CHAIN: { model: string; apiKey: string }[] = [
  ...(process.env.OPENROUTER_API_KEY
    ? [{ model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini", apiKey: process.env.OPENROUTER_API_KEY }]
    : []),
];

type AIMessage = { role: string; content: string };

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestOpenRouterModel(
  modelConfig: { model: string; apiKey: string },
  messages: AIMessage[],
  controller: AbortController,
): Promise<string> {
  const timeoutId = setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(OPENROUTER_BASE_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Authorization": `Bearer ${modelConfig.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Medajal AI",
      },
      body: JSON.stringify({ model: modelConfig.model, messages }),
    });

    const data: any = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!response.ok || !content) {
      const reason = data?.error?.message ?? `HTTP ${response.status}`;
      throw new Error(reason);
    }

    return content;
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildLocalFinanceFallback(input: {
  totalIncome: number;
  totalSpend: number;
  totalDebt: number;
  topCategory?: [string, number];
  unpaidBills: any[];
  overdueBills: any[];
  goalsRows: any[];
  budgetsRows: any[];
}) {
  const savings = input.totalIncome - input.totalSpend;
  const savingsRate = input.totalIncome > 0 ? (savings / input.totalIncome) * 100 : 0;
  const nearLimitBudget = input.budgetsRows
    .map((budget: any) => {
      const spent = Number(budget.spent || 0);
      const amount = Number(budget.amount || 0);
      const ratio = amount > 0 ? (spent / amount) * 100 : 0;
      return { category: budget.category, spent, amount, ratio };
    })
    .sort((left: any, right: any) => right.ratio - left.ratio)[0];

  const actionItems: string[] = [];
  if (input.overdueBills.length > 0) {
    actionItems.push(`Pay ${input.overdueBills.length} overdue bill${input.overdueBills.length > 1 ? "s" : ""} first.`);
  }
  if (savingsRate < 10 && input.totalIncome > 0) {
    actionItems.push(`Your savings rate is ${savingsRate.toFixed(1)}%, so reduce non-essential spending this week.`);
  }
  if (input.topCategory) {
    actionItems.push(`Review ${input.topCategory[0]} spending, which is currently your largest expense category.`);
  }
  if (input.totalDebt > 0) {
    actionItems.push(`Keep extra cash focused on debt with the highest interest rate.`);
  }
  if (input.goalsRows.length > 0) {
    actionItems.push(`Add a small contribution to \"${input.goalsRows[0].title}\" to keep goal momentum.`);
  }
  if (nearLimitBudget && nearLimitBudget.ratio >= 80) {
    actionItems.push(`${nearLimitBudget.category} is at ${nearLimitBudget.ratio.toFixed(0)}% of budget, so avoid extra spending there.`);
  }

  const summaryLines = [
    "The AI provider is slow right now, so this is a local quick analysis based on your current numbers.",
    `Income: $${input.totalIncome.toFixed(2)}`,
    `Spending: $${input.totalSpend.toFixed(2)}`,
    `Net savings: $${savings.toFixed(2)} (${savingsRate.toFixed(1)}%)`,
    `Outstanding debt: $${input.totalDebt.toFixed(2)}`,
    `Unpaid bills: ${input.unpaidBills.length} (${input.overdueBills.length} overdue)`,
  ];

  if (input.topCategory) {
    summaryLines.push(`Top spending category: ${input.topCategory[0]} at $${input.topCategory[1].toFixed(2)}`);
  }

  if (actionItems.length === 0) {
    actionItems.push("Your finances look stable right now. Keep logging transactions to improve future advice.");
  }

  return `${summaryLines.join("\n")}\n\nSuggested next steps:\n${actionItems.map((item, index) => `${index + 1}. ${item}`).join("\n")}`;
}

/**
 * Sends a chat request to OpenRouter with automatic fallback.
 * Starts faster models first and staggers stronger fallbacks to avoid serial 14s waits.
 */
async function openRouterChat(messages: AIMessage[]): Promise<string> {
  const errors: string[] = [];
  const controllers: AbortController[] = [];
  let resolved = false;

  const attempts = AI_FALLBACK_CHAIN.map(async (modelConfig, index) => {
    if (index > 0) {
      await sleep(index * AI_FALLBACK_STAGGER_MS);
    }

    if (resolved) {
      throw new Error("Skipped after earlier success");
    }

    const controller = new AbortController();
    controllers.push(controller);

    try {
      console.log(`[AI] Trying model: ${modelConfig.model}`);
      const content = await requestOpenRouterModel(modelConfig, messages, controller);
      resolved = true;
      console.log(`[AI] Success with: ${modelConfig.model}`);
      return content;
    } catch (err: any) {
      if (resolved && err.name === "AbortError") {
        throw err;
      }

      const reason = err.name === "AbortError" ? `Timeout after ${AI_REQUEST_TIMEOUT_MS}ms` : err.message;
      console.warn(`[AI] ${modelConfig.model} failed: ${reason}`);
      errors.push(`${modelConfig.model}: ${reason}`);
      throw err;
    }
  });

  try {
    return await Promise.any(attempts);
  } catch {
    throw new Error(`All AI models failed:\n${errors.join("\n")}`);
  } finally {
    resolved = true;
    for (const controller of controllers) {
      controller.abort();
    }
  }
}

// Basic JSON DB for Local Persistence
const DB_FILE = path.join(process.cwd(), "db.json");

async function initDB() {
  try {
    await fs.access(DB_FILE);
  } catch {
    const initialData = {
      transactions: [],
      goals: [],
      budgets: {
        Housing: 1500,
        Food: 600,
        Transport: 300,
        Entertainment: 200,
        Utilities: 200,
        Shopping: 300,
      },
    };
    await fs.writeFile(DB_FILE, JSON.stringify(initialData, null, 2));
  }
}

async function readDB() {
  const data = await fs.readFile(DB_FILE, "utf-8");
  return JSON.parse(data);
}

async function writeDB(data: any) {
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2));
}

type AuthTokenPayload = {
  id: number;
  email: string;
  name: string;
};

type AuthenticatedRequest = Request & {
  user?: AuthTokenPayload;
};

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload | string;
    if (!decoded || typeof decoded === "string" || typeof decoded.id !== "number") {
      return res.status(401).json({ error: "Invalid token. Please log in again." });
    }

    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
    };
    return next();
  } catch (error: any) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Session expired. Please log in again." });
    }
    return res.status(401).json({ error: "Invalid token. Please log in again." });
  }
}

function getAuthenticatedUserId(req: Request) {
  const user = (req as AuthenticatedRequest).user;
  if (!user) {
    throw new Error("Authenticated user missing");
  }
  return user.id;
}

// --- API ROUTES ---

app.use("/api", (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (req.path === "/health" || req.path.startsWith("/auth")) {
    return next();
  }
  return requireAuth(req, res, next);
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/data", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const data = {
      transactions: [],
      goals: [],
      budgets: {} as Record<string, any>,
      resources: [],
    };

    // Fetch budgets from MySQL and merge into data
    const [budgetsRows]: any = await pool.query("SELECT * FROM budgets WHERE user_id = ?", [userId]);
    const formattedBudgets: Record<string, any> = {};
    for (const b of budgetsRows) {
      formattedBudgets[b.category] = { id: b.id, amount: b.amount, spent: b.spent, period: b.period, alert: b.alert };
    }
    data.budgets = formattedBudgets;

    // Fetch transactions from MySQL
    const [transactionsRows]: any = await pool.query("SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC", [userId]);
    data.transactions = transactionsRows;

    // Fetch goals from MySQL
    const [goalsRows]: any = await pool.query("SELECT * FROM goals WHERE user_id = ?", [userId]);
    data.goals = goalsRows;

    // Fetch resources from MySQL
    const [resourcesRows]: any = await pool.query("SELECT * FROM resources WHERE user_id = ?", [userId]);
    data.resources = resourcesRows;

    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to read data" });
  }
});

app.post("/api/transactions", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    let transaction = req.body;
    if (!transaction.merchant || typeof transaction.merchant !== "string" || isNaN(transaction.amount)) {
      return res.status(400).json({ error: "Invalid transaction parameters: missing merchant or valid amount" });
    }

    // Auto-categorize if no explicit category is provided
    if (!transaction.category || transaction.category === "Uncategorized") {
      try {
        const categories = ["Housing", "Food", "Transport", "Entertainment", "Utilities", "Shopping", "Income", "Healthcare", "Other"];

        const responseText = await openRouterChat([
          {
            role: "user",
            content: `Categorize this transaction: "${transaction.merchant || transaction.title}" for $${transaction.amount}. Available categories: ${categories.join(", ")}. Reply ONLY with a JSON object in this exact format: {"category": "Selected Category"}`
          }
        ]);

        const cleanText = responseText.trim().replace(/^```json\s*|\s*```$/g, '');
        const categoryData = JSON.parse(cleanText);
        if (categories.includes(categoryData.category)) {
          transaction.category = categoryData.category;
        } else {
          transaction.category = "Other";
        }
      } catch (err) {
        console.error("Auto-categorization failed", err);
      }
    }

    if (!transaction.category) {
      transaction.category = "Uncategorized";
    }

    transaction.id = Date.now().toString();
    transaction.date = transaction.date || new Date().toISOString();

    await pool.query(
      "INSERT INTO transactions (id, user_id, merchant, amount, date, category, note) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [transaction.id, userId, transaction.merchant || transaction.title, transaction.amount, new Date(transaction.date), transaction.category, transaction.note]
    );

    res.json(transaction);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to add transaction" });
  }
});

app.delete("/api/transactions/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    await pool.query("DELETE FROM transactions WHERE id = ? AND user_id = ?", [req.params.id, userId]);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete transaction" });
  }
});

app.post("/api/budgets", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { category, amount, period, alert } = req.body;
    if (!category || typeof category !== "string" || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: "Invalid budget parameters" });
    }

    const [existing]: any = await pool.query("SELECT * FROM budgets WHERE category = ? AND user_id = ?", [category, userId]);

    if (existing.length > 0) {
      await pool.query("UPDATE budgets SET amount = ?, period = ?, alert = ? WHERE category = ? AND user_id = ?", [amount, period, alert, category, userId]);
    } else {
      await pool.query("INSERT INTO budgets (user_id, category, amount, period, alert) VALUES (?, ?, ?, ?, ?)", [userId, category, amount, period, alert]);
    }

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update budget" });
  }
});

app.post("/api/budgets/spend", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { category, amount } = req.body;
    if (!category || typeof category !== "string" || isNaN(amount) || amount === 0) {
      return res.status(400).json({ error: "Invalid spend parameters" });
    }

    const [existing]: any = await pool.query("SELECT * FROM budgets WHERE category = ? AND user_id = ?", [category, userId]);
    if (existing.length > 0) {
      const currentSpent = Number(existing[0].spent || 0);
      const newSpent = currentSpent + Math.abs(amount);
      await pool.query("UPDATE budgets SET spent = ? WHERE category = ? AND user_id = ?", [newSpent, category, userId]);
    }

    const id = Date.now().toString();
    await pool.query(
      "INSERT INTO transactions (id, user_id, merchant, amount, date, category) VALUES (?, ?, ?, ?, ?, ?)",
      [id, userId, `${category} Expense`, -Math.abs(amount), new Date().toISOString(), category]
    );
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to process budget spend" });
  }
});

app.delete("/api/budgets/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    await pool.query("DELETE FROM budgets WHERE id = ? AND user_id = ?", [req.params.id, userId]);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete budget" });
  }
});

app.post("/api/goals", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { title, current, target } = req.body;
    if (!title || typeof title !== "string" || isNaN(current) || isNaN(target) || target <= 0) {
      return res.status(400).json({ error: "Invalid goal parameters" });
    }

    const id = Date.now().toString();

    await pool.query(
      "INSERT INTO goals (id, user_id, title, current, target) VALUES (?, ?, ?, ?, ?)",
      [id, userId, title, current, target]
    );

    res.json({ id, title, current, target });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to add goal" });
  }
});

app.put("/api/goals/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { id } = req.params;
    const { amount } = req.body; 
    // update current amount
    await pool.query("UPDATE goals SET current = current + ? WHERE id = ? AND user_id = ?", [amount, id, userId]);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update goal" });
  }
});

app.delete("/api/goals/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    await pool.query("DELETE FROM goals WHERE id = ? AND user_id = ?", [req.params.id, userId]);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete goal" });
  }
});

// --- SMART NOTIFICATIONS ---
app.get("/api/notifications", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const [[transactionsRows], [budgetsRows], [goalsRows], [billsRows], [debtsRows]]: any[] = await Promise.all([
      pool.query("SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC LIMIT 100", [userId]),
      pool.query("SELECT * FROM budgets WHERE user_id = ?", [userId]),
      pool.query("SELECT * FROM goals WHERE user_id = ?", [userId]),
      pool.query("SELECT * FROM bills WHERE user_id = ?", [userId]),
      pool.query("SELECT * FROM debts WHERE user_id = ?", [userId]),
    ]);

    const today = new Date();
    const todayDay = today.getDate();
    const notifications: any[] = [];

    // 1. Overdue bills
    billsRows.filter((b: any) => !b.is_paid && b.due_day < todayDay).forEach((b: any) => {
      notifications.push({
        id: `bill-overdue-${b.id}`,
        type: "urgent",
        category: "bills",
        title: "Bill Overdue",
        message: `${b.title} ($${Number(b.amount).toFixed(2)}) was due on day ${b.due_day} of this month.`,
        action: "/bills",
      });
    });

    // 2. Bills due within 3 days
    billsRows.filter((b: any) => !b.is_paid && b.due_day >= todayDay && b.due_day <= todayDay + 3).forEach((b: any) => {
      const daysLeft = b.due_day - todayDay;
      notifications.push({
        id: `bill-due-${b.id}`,
        type: "warning",
        category: "bills",
        title: "Bill Due Soon",
        message: `${b.title} ($${Number(b.amount).toFixed(2)}) is due in ${daysLeft === 0 ? "today" : `${daysLeft} day${daysLeft > 1 ? "s" : ""}`}.`,
        action: "/bills",
      });
    });

    // 3. Budget categories over limit or near limit (>80%)
    const spendByCategory: Record<string, number> = {};
    transactionsRows.forEach((t: any) => {
      if (t.category !== "Income") {
        spendByCategory[t.category] = (spendByCategory[t.category] || 0) + Number(t.amount);
      }
    });
    budgetsRows.forEach((b: any) => {
      const spent = spendByCategory[b.category] || 0;
      const pct = b.amount > 0 ? (spent / Number(b.amount)) * 100 : 0;
      if (pct >= 100) {
        notifications.push({
          id: `budget-over-${b.id}`,
          type: "urgent",
          category: "budget",
          title: "Budget Exceeded",
          message: `${b.category} budget is over limit — spent $${spent.toFixed(2)} of $${Number(b.amount).toFixed(2)}.`,
          action: "/budgets",
        });
      } else if (pct >= 80) {
        notifications.push({
          id: `budget-warn-${b.id}`,
          type: "warning",
          category: "budget",
          title: "Budget Running Low",
          message: `${b.category} is at ${pct.toFixed(0)}% of budget ($${spent.toFixed(2)} / $${Number(b.amount).toFixed(2)}).`,
          action: "/budgets",
        });
      }
    });

    // 4. Low savings rate
    const totalIncome = transactionsRows.filter((t: any) => t.category === "Income").reduce((s: number, t: any) => s + Number(t.amount), 0);
    const totalSpend  = transactionsRows.filter((t: any) => t.category !== "Income").reduce((s: number, t: any) => s + Number(t.amount), 0);
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalSpend) / totalIncome) * 100 : null;
    if (savingsRate !== null && savingsRate < 10 && totalIncome > 0) {
      notifications.push({
        id: "savings-low",
        type: "warning",
        category: "savings",
        title: "Low Savings Rate",
        message: `You're saving only ${savingsRate.toFixed(1)}% of income. Aim for 20%+ for financial health.`,
        action: "/analytics",
      });
    }

    // 5. Goals with zero progress
    goalsRows.filter((g: any) => Number(g.current) === 0).forEach((g: any) => {
      notifications.push({
        id: `goal-empty-${g.id}`,
        type: "info",
        category: "goals",
        title: "Goal Not Started",
        message: `"${g.title}" goal has no savings yet. Start adding contributions!`,
        action: "/goals",
      });
    });

    // 6. High debt warning
    const totalDebt = debtsRows.reduce((s: number, d: any) => s + Number(d.remaining), 0);
    if (totalDebt > 5000) {
      notifications.push({
        id: "debt-high",
        type: "info",
        category: "debt",
        title: "Debt Tracker Reminder",
        message: `You have $${totalDebt.toLocaleString()} in tracked debt. Check your payoff strategy.`,
        action: "/debts",
      });
    }

    // 7. No recent transactions (inactive tracking)
    if (transactionsRows.length > 0) {
      const lastDate = new Date(transactionsRows[0].date);
      const daysSince = Math.floor((today.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSince >= 7) {
        notifications.push({
          id: "tracking-stale",
          type: "info",
          category: "tracking",
          title: "No Recent Transactions",
          message: `No transactions logged in ${daysSince} days. Keep your records up to date!`,
          action: "/",
        });
      }
    } else {
      notifications.push({
        id: "tracking-empty",
        type: "info",
        category: "tracking",
        title: "Start Tracking",
        message: "You haven't logged any transactions yet. Add your first entry!",
        action: "/",
      });
    }

    res.json(notifications);
  } catch (error) {
    console.error("[/api/notifications error]", error);
    res.status(500).json({ error: "Failed to generate notifications" });
  }
});

app.post("/api/chat", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { message } = req.body;

    // Pull ALL financial data from MySQL for maximum context
    const [[transactionsRows], [budgetsRows], [goalsRows], [billsRows], [debtsRows], [nwRows]]: any[] = await Promise.all([
      pool.query("SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC LIMIT ?", [userId, AI_CHAT_TRANSACTION_LIMIT]),
      pool.query("SELECT * FROM budgets WHERE user_id = ?", [userId]),
      pool.query("SELECT * FROM goals WHERE user_id = ?", [userId]),
      pool.query("SELECT * FROM bills WHERE user_id = ?", [userId]),
      pool.query("SELECT * FROM debts WHERE user_id = ?", [userId]),
      pool.query("SELECT * FROM net_worth WHERE user_id = ?", [userId]),
    ]);

    // Format budgets
    const formattedBudgets: Record<string, any> = {};
    for (const b of budgetsRows) {
      formattedBudgets[b.category] = { amount: Number(b.amount), period: b.period };
    }

    // Compute quick stats
    const totalSpend = transactionsRows
      .filter((t: any) => t.category !== "Income")
      .reduce((s: number, t: any) => s + Number(t.amount), 0);
    const totalIncome = transactionsRows
      .filter((t: any) => t.category === "Income")
      .reduce((s: number, t: any) => s + Number(t.amount), 0);
    const totalDebt = debtsRows.reduce((s: number, d: any) => s + Number(d.remaining), 0);
    const totalAssets = nwRows.filter((e: any) => e.type === "asset").reduce((s: number, e: any) => s + Number(e.amount), 0);
    const totalLiabilities = nwRows.filter((e: any) => e.type === "liability").reduce((s: number, e: any) => s + Number(e.amount), 0);
    const netWorth = totalAssets - totalLiabilities;
    const unpaidBills = billsRows.filter((b: any) => !b.is_paid);
    const overdueBills = unpaidBills.filter((b: any) => b.due_day < new Date().getDate());
    const spendByCategory = transactionsRows.reduce((acc: Record<string, number>, t: any) => {
      if (t.category !== "Income") {
        acc[t.category] = (acc[t.category] || 0) + Math.abs(Number(t.amount));
      }
      return acc;
    }, {});
    const topCategory = (Object.entries(spendByCategory) as Array<[string, number]>).sort((left, right) => right[1] - left[1])[0];

    const context = `You are Medajal AI, a brilliant and empathetic personal financial AI advisor. You have full access to the user's real financial data below.

RULES:
- Use markdown formatting (bold, bullet lists, numbered lists) to structure responses clearly.
- Always reference the user's ACTUAL numbers — never give generic advice without grounding it in their data.
- Be concise, warm, and empowering. Avoid walls of text.
- When relevant, suggest specific action steps the user can take TODAY.
- If asked for a plan, provide numbered steps with realistic timelines.
- Be like a top-tier financial advisor who genuinely cares about the user's success.

=== USER FINANCIAL SNAPSHOT ===

SPENDING & INCOME (Last ${AI_CHAT_TRANSACTION_LIMIT} transactions):
- Total Income: $${totalIncome.toFixed(2)}
- Total Spending: $${totalSpend.toFixed(2)}
- Net Savings: $${(totalIncome - totalSpend).toFixed(2)}
- Savings Rate: ${totalIncome > 0 ? ((totalIncome - totalSpend) / totalIncome * 100).toFixed(1) : 0}%

BUDGETS:
${JSON.stringify(formattedBudgets, null, 2)}

RECENT TRANSACTIONS (last ${AI_CHAT_TRANSACTION_LIMIT}):
${transactionsRows.map((t: any) => `- ${t.merchant}: $${t.amount} (${t.category}) on ${new Date(t.date).toLocaleDateString()}`).join("\n")}

SAVINGS GOALS:
${goalsRows.length === 0 ? "No goals set." : goalsRows.map((g: any) => `- ${g.title}: $${g.current}/$${g.target} (${Math.round(g.current/g.target*100)}%)`).join("\n")}

BILLS:
- Total monthly bills: $${billsRows.reduce((s: number, b: any) => s + Number(b.amount), 0).toFixed(2)}
- Unpaid bills: ${unpaidBills.length}
- Overdue bills: ${overdueBills.length}
${billsRows.map((b: any) => `- ${b.title}: $${b.amount}/mo, due day ${b.due_day}, ${b.is_paid ? "PAID" : "UNPAID"}`).join("\n")}

DEBTS:
- Total remaining debt: $${totalDebt.toFixed(2)}
${debtsRows.length === 0 ? "No debts tracked." : debtsRows.map((d: any) => `- ${d.title}: $${d.remaining} remaining of $${d.total} at ${d.interest_rate}% APR`).join("\n")}

NET WORTH:
- Total Assets: $${totalAssets.toFixed(2)}
- Total Liabilities: $${totalLiabilities.toFixed(2)}
- Net Worth: $${netWorth.toFixed(2)}
${nwRows.length === 0 ? "No entries tracked." : nwRows.map((e: any) => `- ${e.label} (${e.type}): $${e.amount}`).join("\n")}
`;

    let fullResponse: string;
    try {
      fullResponse = await openRouterChat([
        { role: "system", content: context },
        { role: "user", content: message }
      ]);
    } catch (aiError: any) {
      console.error("[/api/chat provider fallback]", aiError?.message ?? aiError);
      fullResponse = buildLocalFinanceFallback({
        totalIncome,
        totalSpend,
        totalDebt,
        topCategory,
        unpaidBills,
        overdueBills,
        goalsRows,
        budgetsRows,
      });
    }

    res.json({ response: fullResponse });
  } catch (error: any) {
    console.error("[/api/chat error]", error);
    res.status(500).json({ error: error?.message ?? "Failed to generate AI response" });
  }
});

app.post("/api/auth/signup", async (req: any, res: any) => {
  try {
    const { name, email, password } = req.body;
    if (!name || typeof name !== "string" || !email || typeof email !== "string" || !email.includes("@") || !password || typeof password !== "string") {
      return res.status(400).json({ error: "Invalid registration parameters. Email must be valid." });
    }

    const [existingUsers]: any = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    if (existingUsers.length > 0) {
      return res.status(400).json({ error: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", [name, email, hashedPassword]);

    res.status(201).json({ message: "User created successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/auth/login", async (req: any, res: any) => {
  try {
    const { email, password } = req.body;
    if (!email || typeof email !== "string" || !password || typeof password !== "string") {
      return res.status(400).json({ error: "Valid email and password are required" });
    }

    const [users]: any = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    if (users.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, {
      expiresIn: "1h",
    });

    res.json({ message: "Logged in successfully", token, user: { name: user.name, email: user.email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// --- SETTINGS: Update profile (name / email) ---
app.put("/api/auth/profile", async (req: any, res: any) => {
  try {
    const { name, email, currentPassword, newPassword } = req.body;
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ error: "Unauthorized" });

    const decoded: any = jwt.verify(token, JWT_SECRET);
    const [users]: any = await pool.query("SELECT * FROM users WHERE id = ?", [decoded.id]);
    if (users.length === 0) return res.status(404).json({ error: "User not found" });

    const user = users[0];

    // If changing password, verify current password first
    if (newPassword) {
      if (!currentPassword) return res.status(400).json({ error: "Current password required" });
      const match = await bcrypt.compare(currentPassword, user.password);
      if (!match) return res.status(400).json({ error: "Current password is incorrect" });
      const hashed = await bcrypt.hash(newPassword, 10);
      await pool.query("UPDATE users SET password = ? WHERE id = ?", [hashed, decoded.id]);
    }

    if (name || email) {
      await pool.query("UPDATE users SET name = ?, email = ? WHERE id = ?",
        [name || user.name, email || user.email, decoded.id]);
    }

    const [updated]: any = await pool.query("SELECT id, name, email FROM users WHERE id = ?", [decoded.id]);
    res.json({ user: updated[0] });
  } catch (error: any) {
    console.error(error);
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "sessions expired please relogin" });
    } else if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ error: "Invalid token. Please log in again." });
    }
    res.status(500).json({ error: error.message || "Server error" });
  }
});

// --- BILLS ---
app.get("/api/bills", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const [rows]: any = await pool.query("SELECT * FROM bills WHERE user_id = ? ORDER BY due_day ASC", [userId]);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.post("/api/bills", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { title, amount, due_day, category } = req.body;
    const id = Date.now().toString();
    await pool.query("INSERT INTO bills (id, user_id, title, amount, due_day, category) VALUES (?,?,?,?,?,?)",
      [id, userId, title, amount, due_day, category || "Other"]);
    res.json({ id, title, amount, due_day, category, is_paid: 0 });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.put("/api/bills/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { is_paid } = req.body;
    await pool.query("UPDATE bills SET is_paid = ? WHERE id = ? AND user_id = ?", [is_paid, req.params.id, userId]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.delete("/api/bills/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    await pool.query("DELETE FROM bills WHERE id = ? AND user_id = ?", [req.params.id, userId]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

// --- DEBTS ---
app.get("/api/debts", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const [rows]: any = await pool.query("SELECT * FROM debts WHERE user_id = ? ORDER BY created_at DESC", [userId]);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.post("/api/debts", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { title, total, remaining, interest_rate, min_payment } = req.body;
    const id = Date.now().toString();
    await pool.query("INSERT INTO debts (id, user_id, title, total, remaining, interest_rate, min_payment) VALUES (?,?,?,?,?,?,?)",
      [id, userId, title, total, remaining, interest_rate || 0, min_payment || 0]);
    res.json({ id, title, total, remaining, interest_rate, min_payment });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.put("/api/debts/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { remaining } = req.body;
    await pool.query("UPDATE debts SET remaining = ? WHERE id = ? AND user_id = ?", [remaining, req.params.id, userId]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.delete("/api/debts/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    await pool.query("DELETE FROM debts WHERE id = ? AND user_id = ?", [req.params.id, userId]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

// --- NET WORTH ---
app.get("/api/net-worth", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const [rows]: any = await pool.query("SELECT * FROM net_worth WHERE user_id = ? ORDER BY type, created_at DESC", [userId]);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.post("/api/net-worth", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { label, type, amount } = req.body;
    const id = Date.now().toString();
    await pool.query("INSERT INTO net_worth (id, user_id, label, type, amount) VALUES (?,?,?,?,?)",
      [id, userId, label, type, amount]);
    res.json({ id, label, type, amount });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

app.delete("/api/net-worth/:id", async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    await pool.query("DELETE FROM net_worth WHERE id = ? AND user_id = ?", [req.params.id, userId]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: "Failed" }); }
});

// Vite Integration
async function startServer() {
  await initDB();
  await initMySQLDB();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
