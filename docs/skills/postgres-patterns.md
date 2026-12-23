# Skill: postgres-patterns

## Purpose

PostgreSQL patterns for Node.js applications. This skill covers connection pooling, query patterns, migrations, and best practices for PostgreSQL with pg library.

## Activation Conditions

Use this skill when:

- Working with PostgreSQL databases
- Implementing data access layers
- Managing database migrations
- Setting up connection pools

## Key Patterns and Practices

### Connection Pooling

```typescript
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20, // Maximum pool size
  idleTimeoutMillis: 30000, // Close idle clients after 30s
  connectionTimeoutMillis: 2000, // Return an error after 2s
});

// Usage
const client = await pool.connect();
try {
  const result = await client.query('SELECT * FROM users WHERE id = $1', [id]);
  return result.rows;
} finally {
  client.release(); // Return to pool
}
```

### Parameterized Queries

Always use parameterized queries to prevent SQL injection:

```typescript
// GOOD - parameterized
const text = 'SELECT * FROM users WHERE email = $1 AND active = $2';
const values = [email, true];
const result = await pool.query(text, values);

// BAD - string interpolation
const text = `SELECT * FROM users WHERE email = '${email}'`;
```

### Repository Pattern

```typescript
interface InvoiceRepo {
  findById(id: string): Promise<InvoiceRow | null>;
  findByMerchant(merchantId: string, limit?: number, offset?: number): Promise<InvoiceRow[]>;
  create(data: NewInvoice): Promise<void>;
  updateStatus(id: string, status: InvoiceStatus): Promise<void>;
  expireStale(): Promise<string[]>;
}

class PostgresInvoiceRepo implements InvoiceRepo {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<InvoiceRow | null> {
    const res = await this.pool.query('SELECT * FROM invoices WHERE id = $1', [id]);
    return res.rows[0] ?? null;
  }

  async expireStale(): Promise<string[]> {
    const res = await this.pool.query(
      'UPDATE invoices SET status = $1 WHERE status = $2 AND expires_at < NOW() RETURNING id',
      ['EXPIRED', 'AWAITING_PAYMENT'],
    );
    return res.rows.map((row) => row.id);
  }
}
```

### Migrations

Use simple SQL migrations:

```sql
-- migrations/001_init.sql
CREATE TABLE merchants (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE invoices (
  id UUID PRIMARY KEY,
  merchant_id INTEGER REFERENCES merchants(id),
  status TEXT NOT NULL CHECK (status IN ('CREATED', 'AWAITING_PAYMENT', 'PAID', 'EXPIRED')),
  amount_zec TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_invoices_merchant ON invoices(merchant_id);
CREATE INDEX idx_invoices_status ON invoices(status);
```

### Connection Management

```typescript
// Pool per module pattern
function createPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

// Health check query
async function checkDbHealth(pool: Pool): Promise<boolean> {
  try {
    const res = await pool.query('SELECT 1');
    return res.rowCount === 1;
  } catch {
    return false;
  }
}
```

## Common Mistakes to Avoid

- Do not create new pools per request
- Always release clients back to the pool
- Use parameterized queries, never string interpolation
- Handle connection errors gracefully
- Do not use SELECT \* on large tables

## Related Skills

- `typescript` - Type safety
- `fastify` - Integration with Fastify
- `postgres` - Database administration

---

\*This skill was adapted from Claude Code Skills by Michael (@Michae2xl).
