import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';

const DB_PATH = path.join(__dirname, '..', 'marcopolo.db');

// Wrapper to give sql.js a similar API to better-sqlite3
class DatabaseWrapper {
  private db!: any;
  private dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  async init(): Promise<void> {
    const SQL = await initSqlJs();
    try {
      if (fs.existsSync(this.dbPath)) {
        const buffer = fs.readFileSync(this.dbPath);
        this.db = new SQL.Database(buffer);
      } else {
        this.db = new SQL.Database();
      }
    } catch {
      this.db = new SQL.Database();
    }
  }

  private save(): void {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(this.dbPath, buffer);
  }

  exec(sql: string): void {
    this.db.run(sql);
    this.save();
  }

  prepare(sql: string) {
    const db = this.db;
    const wrapper = this;

    return {
      run(...params: any[]) {
        db.run(sql, params);
        wrapper.save();
        // Simulate lastInsertRowid
        const rowIdResult = db.exec('SELECT last_insert_rowid() as id');
        const lastInsertRowid = rowIdResult.length > 0 ? rowIdResult[0].values[0][0] : 0;
        const changesResult = db.exec('SELECT changes() as c');
        const changes = changesResult.length > 0 ? changesResult[0].values[0][0] : 0;
        return { lastInsertRowid, changes };
      },

      get(...params: any[]) {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        if (stmt.step()) {
          const cols = stmt.getColumnNames();
          const vals = stmt.get();
          const row: any = {};
          cols.forEach((col: string, i: number) => {
            row[col] = vals[i];
          });
          stmt.free();
          return row;
        }
        stmt.free();
        return undefined;
      },

      all(...params: any[]) {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        const rows: any[] = [];
        while (stmt.step()) {
          const cols = stmt.getColumnNames();
          const vals = stmt.get();
          const row: any = {};
          cols.forEach((col: string, i: number) => {
            row[col] = vals[i];
          });
          rows.push(row);
        }
        stmt.free();
        return rows;
      },
    };
  }
}

const db = new DatabaseWrapper(DB_PATH);

export async function initializeDatabase(): Promise<void> {
  await db.init();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'buyer',
      wallet_address TEXT UNIQUE NOT NULL,
      avatar_url TEXT,
      bio TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS wallets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      staked_amount REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      shipping_cost REAL NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'general',
      stock INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      FOREIGN KEY (seller_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS product_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      score INTEGER NOT NULL CHECK (score >= 1 AND score <= 5),
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      UNIQUE(product_id, user_id),
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL,
      seller_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      total_price REAL NOT NULL,
      shipping_cost REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      tx_id TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      FOREIGN KEY (buyer_id) REFERENCES users(id),
      FOREIGN KEY (seller_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      block_index INTEGER NOT NULL,
      hash TEXT NOT NULL,
      previous_hash TEXT NOT NULL,
      validator TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      transactions TEXT NOT NULL
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS stakers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_address TEXT UNIQUE NOT NULL,
      stake_amount REAL NOT NULL DEFAULT 0
    )
  `);

  // Create indexes (ignore if exist)
  try { db.exec('CREATE INDEX idx_products_seller ON products(seller_id)'); } catch {}
  try { db.exec('CREATE INDEX idx_products_category ON products(category)'); } catch {}
  try { db.exec('CREATE INDEX idx_comments_product ON comments(product_id)'); } catch {}
  try { db.exec('CREATE INDEX idx_ratings_product ON ratings(product_id)'); } catch {}
  try { db.exec('CREATE INDEX idx_orders_buyer ON orders(buyer_id)'); } catch {}
  try { db.exec('CREATE INDEX idx_orders_seller ON orders(seller_id)'); } catch {}
}

export default db;
