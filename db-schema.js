import mysql from "mysql2/promise";

export const USER_OWNED_TABLES = ["bills", "debts", "net_worth", "budgets", "transactions", "goals", "resources"];

function escapeIdentifier(value) {
  return String(value).replace(/`/g, "``");
}

export async function ensureMySQLDatabase(config) {
  const adminConnection = await mysql.createConnection({
    host: config.host,
    user: config.user,
    password: config.password,
  });

  try {
    const databaseName = escapeIdentifier(config.database);
    await adminConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await adminConnection.end();
  }
}

export async function applyMySQLSchema(connection) {
  await connection.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) DEFAULT '',
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(255) DEFAULT ''
  `).catch(() => {});

  await connection.query(`
    CREATE TABLE IF NOT EXISTS bills (
      id VARCHAR(255) PRIMARY KEY,
      user_id INT NULL,
      title VARCHAR(255) NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      due_day INT NOT NULL,
      category VARCHAR(100) DEFAULT 'Other',
      is_paid TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS debts (
      id VARCHAR(255) PRIMARY KEY,
      user_id INT NULL,
      title VARCHAR(255) NOT NULL,
      total DECIMAL(10,2) NOT NULL,
      remaining DECIMAL(10,2) NOT NULL,
      interest_rate DECIMAL(5,2) DEFAULT 0.00,
      min_payment DECIMAL(10,2) DEFAULT 0.00,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS net_worth (
      id VARCHAR(255) PRIMARY KEY,
      user_id INT NULL,
      label VARCHAR(255) NOT NULL,
      type ENUM('asset','liability') NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS budgets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      category VARCHAR(255) NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      spent DECIMAL(10, 2) DEFAULT 0.00,
      period VARCHAR(50) DEFAULT 'monthly',
      alert DECIMAL(5, 2) DEFAULT 80.00,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS transactions (
      id VARCHAR(255) PRIMARY KEY,
      user_id INT NULL,
      merchant VARCHAR(255) NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      date DATETIME NOT NULL,
      category VARCHAR(255) DEFAULT 'Uncategorized',
      note TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS goals (
      id VARCHAR(255) PRIMARY KEY,
      user_id INT NULL,
      title VARCHAR(255) NOT NULL,
      current DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      target DECIMAL(10, 2) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS resources (
      id VARCHAR(255) PRIMARY KEY,
      user_id INT NULL,
      title VARCHAR(255) NOT NULL,
      type VARCHAR(50) NOT NULL,
      category VARCHAR(50) NOT NULL,
      readTime VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  for (const table of USER_OWNED_TABLES) {
    await connection.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS user_id INT NULL`).catch(() => {});
  }

  await connection.query(`
    ALTER TABLE budgets ADD COLUMN IF NOT EXISTS spent DECIMAL(10, 2) DEFAULT 0.00
  `).catch(() => {});

  const [userRows] = await connection.query("SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1");
  if (userRows.length > 0) {
    const legacyOwnerId = userRows[0].id;
    const claimedTables = [];

    for (const table of USER_OWNED_TABLES) {
      const [result] = await connection
        .query(`UPDATE ${table} SET user_id = ? WHERE user_id IS NULL`, [legacyOwnerId])
        .catch(() => [{ affectedRows: 0 }]);

      if (result?.affectedRows > 0) {
        claimedTables.push(`${table}:${result.affectedRows}`);
      }
    }

    if (claimedTables.length > 0) {
      console.log(`[MySQL] Claimed legacy unowned rows for user ${legacyOwnerId}: ${claimedTables.join(", ")}`);
    }
  }
}