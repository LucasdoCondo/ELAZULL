# Skill: fastify

## Purpose

Fastify is a fast and low overhead web framework, emphasizing performance and schema-based validation. This skill covers best practices for building Fastify services with TypeScript.

## Activation Conditions

Use this skill when:

- Building REST APIs with Fastify
- Needing high-performance HTTP services
- Implementing schema-based validation
- Setting up plugins and decorators

## Key Patterns and Practices

### Schema-based Validation

Always define your request/response schemas upfront for:

- Automatic validation
- Type safety
- OpenAPI generation
- Performance optimization

```typescript
const userSchema = {
  body: Type.Object({
    email: Type.String({ format: 'email' }),
    name: Type.String({ minLength: 1 }),
  }),
  response: Type.Object({
    id: Type.String(),
    email: Type.String(),
  }),
};

app.post('/users', { schema: userSchema }, handler);
```

### Plugin Architecture

Use plugins for modularity and code reuse:

```typescript
// plugins/db.ts
export const dbPlugin: FastifyPluginAsync<{ dbUrl: string }> = async (fastify, options) => {
  const db = new Pool({ connectionString: options.dbUrl });
  fastify.decorate('db', db);
};

// server.ts
await fastify.register(dbPlugin, { dbUrl: process.env.DATABASE_URL });
```

### Decorator Pattern

Extend Fastify instance with custom decorators:

```typescript
import { FastifyInstance } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    db: Pool;
    config: AppConfig;
  }
}
```

## Common Mistakes to Avoid

- Do not skip schema validation
- Avoid global state in plugins
- Use proper TypeScript module augmentation
- Handle errors consistently

## Related Skills

- `typescript` - Type safety
- `zod` - Schema validation alternative
- `eslint` - Code quality

---

\*This skill was adapted from Claude Code Skills by Michael (@Michae2xl).
