import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs/promises";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;
app.use(express.json());

// Initialize GenAI
const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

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

// --- API ROUTES ---

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/data", async (req, res) => {
  try {
    const data = await readDB();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to read data" });
  }
});

app.post("/api/transactions", async (req, res) => {
  try {
    const data = await readDB();
    let transaction = req.body;

    // Auto-categorize if Gemini is enabled and no explicit category is provided
    if (ai && (!transaction.category || transaction.category === "Uncategorized")) {
      try {
        const categories = ["Housing", "Food", "Transport", "Entertainment", "Utilities", "Shopping", "Income", "Healthcare", "Other"];
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Categorize this transaction: "${transaction.merchant || transaction.title}" for $${transaction.amount}. Available categories: ${categories.join(", ")}.`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  description: "The category that best fits the transaction.",
                },
              },
              required: ["category"],
            },
          },
        });
        const categoryData = JSON.parse(response.text.trim());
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
    
    data.transactions.push(transaction);
    await writeDB(data);
    res.json(transaction);
  } catch (error) {
    res.status(500).json({ error: "Failed to add transaction" });
  }
});

app.delete("/api/transactions/:id", async (req, res) => {
  try {
    const data = await readDB();
    data.transactions = data.transactions.filter((t: any) => t.id !== req.params.id);
    await writeDB(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete transaction" });
  }
});

app.post("/api/budgets", async (req, res) => {
  try {
    const data = await readDB();
    const { category, amount, period, alert } = req.body;
    
    // Support either legacy number or detailed object
    data.budgets[category] = { amount, period, alert };
    
    await writeDB(data);
    res.json(data.budgets);
  } catch (error) {
    res.status(500).json({ error: "Failed to update budget" });
  }
});

app.post("/api/goals", async (req, res) => {
  try {
    const data = await readDB();
    const { title, current, target } = req.body;
    const goal = { id: Date.now().toString(), title, current, target };
    data.goals.push(goal);
    await writeDB(data);
    res.json(goal);
  } catch (error) {
    res.status(500).json({ error: "Failed to add goal" });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!ai) {
      return res.status(400).json({ response: "AI features require GEMINI_API_KEY environment variable to be set." });
    }
    const { message } = req.body;
    const dbData = await readDB();
    
    // Provide a summary of finances for context
    const recentTransactions = dbData.transactions.slice(-20); // Last 20
    const context = `
You are Lumina, an intelligent financial assistant for a personal finance app. Provide concise, premium, high-quality advice. 
Never format output as a wall of text. Use bullet points or short paragraphs. Avoid robotic language. Be empowering and supportive.
User's data summary:
Budgets: ${JSON.stringify(dbData.budgets)}
Recent Transactions: ${JSON.stringify(recentTransactions)}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite-preview",
      contents: message,
      config: {
        systemInstruction: context,
      },
    });

    res.json({ response: response.text });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to generate AI response" });
  }
});

// Vite Integration
async function startServer() {
  await initDB();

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
