import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { applyMySQLSchema, ensureMySQLDatabase } from "./db-schema.js";

dotenv.config();

const mysqlConfig = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "budget_app",
};

export const pool = mysql.createPool({
  host: mysqlConfig.host,
  user: mysqlConfig.user,
  password: mysqlConfig.password,
  database: mysqlConfig.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export async function initMySQLDB() {
  try {
    await ensureMySQLDatabase(mysqlConfig);
    const connection = await pool.getConnection();
    try {
      await applyMySQLSchema(connection);
    } finally {
      connection.release();
    }

    console.log("MySQL Database initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize MySQL Database. Please check your MySQL server:", error);
    // Optionally we could fall back to JSON DB or just continue
  }
}
