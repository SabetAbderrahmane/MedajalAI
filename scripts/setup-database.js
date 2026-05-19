import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { applyMySQLSchema, ensureMySQLDatabase } from "../db-schema.js";

dotenv.config();

const config = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "budget_app",
};

async function main() {
  console.log(`[setup-db] Ensuring database \"${config.database}\" exists on ${config.host}...`);
  await ensureMySQLDatabase(config);

  const connection = await mysql.createConnection(config);
  try {
    await applyMySQLSchema(connection);
    console.log(`[setup-db] Database \"${config.database}\" is ready.`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("[setup-db] Failed to prepare the database.");
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});