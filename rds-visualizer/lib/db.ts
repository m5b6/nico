import { Pool } from 'pg';
import { newDb, IMemoryDb } from 'pg-mem';

// Global declaration to preserve mock DB state in dev (like Hot Module Replacement)
declare global {
  var _mockDb: IMemoryDb | undefined;
  var _pool: Pool | undefined;
}

const USE_MOCK = process.env.MOCK_DB === 'true' || process.env.NEXT_PUBLIC_MOCK_DB === 'true';

let pool: Pool | null = null;
let mockDb: IMemoryDb | null = null;

if (USE_MOCK) {
  if (!global._mockDb) {
    console.log('Initializing Mock Database (pg-mem)...');
    const db = newDb();
    
    // Seed the mock database
    db.public.none(`
      CREATE TABLE users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE products (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        category TEXT
      );

      CREATE TABLE orders (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        product_id INTEGER REFERENCES products(id),
        quantity INTEGER DEFAULT 1,
        total_price DECIMAL(10,2),
        created_at TIMESTAMP DEFAULT NOW()
      );

      INSERT INTO users (name, email) VALUES 
        ('Alice Johnson', 'alice@example.com'),
        ('Bob Smith', 'bob@example.com'),
        ('Charlie Brown', 'charlie@example.com');

      INSERT INTO products (name, price, category) VALUES
        ('Laptop', 999.99, 'Electronics'),
        ('Coffee Mug', 12.50, 'Home'),
        ('Notebook', 5.00, 'Stationery'),
        ('Headphones', 199.99, 'Electronics');

      INSERT INTO orders (user_id, product_id, quantity, total_price) VALUES
        (1, 1, 1, 999.99),
        (1, 4, 1, 199.99),
        (2, 2, 2, 25.00),
        (3, 3, 5, 25.00);
    `);
    
    global._mockDb = db;
  }
  mockDb = global._mockDb;
} else {
  if (!process.env.DATABASE_URL) {
    // throw new Error('DATABASE_URL environment variable is not defined');
    console.warn("DATABASE_URL not defined. Set MOCK_DB=true to use local mock.");
  } else {
    if (!global._pool) {
      global._pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
      });
    }
    pool = global._pool;
  }
}

export async function query(text: string, params?: any[]) {
  const start = Date.now();
  let res;

  try {
    if (USE_MOCK && mockDb) {
      // pg-mem doesn't support parameterized queries exactly like pg in all cases, 
      // but the .query() adapter does.
      // We will use the 'public' adapter.
      // However, pg-mem's .query() returns an array, not a pg Result object.
      // We need to return { rows, rowCount, fields }.
       
      // Using adapters.createPg() might be better but let's stick to direct usage for simplicity if possible,
      // actually adapters.createPg() creates a fake 'pg' module. 
      // Let's just use db.public.query which returns results directly.
      
      const rows = mockDb.public.query(text, params);
      // Mock fields as we don't get them easily from pg-mem simple query
      // For the visualizer, we can inspect the first row.
      const fields = rows.length > 0 
        ? Object.keys(rows[0]).map(k => ({ name: k, dataTypeID: 0 })) 
        : [];
      
      res = {
        rows,
        rowCount: rows.length,
        fields
      };
      
    } else if (pool) {
      res = await pool.query(text, params);
    } else {
      throw new Error("No database connection available (Mock is off, DATABASE_URL missing)");
    }
  } catch (err) {
    console.error('Query Error', err);
    throw err;
  }

  const duration = Date.now() - start;
  console.log('executed query', { text, duration, rows: res.rowCount, mode: USE_MOCK ? 'MOCK' : 'RDS' });
  return res;
}
