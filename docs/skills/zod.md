# Skill: zod

## Purpose

Zod is a TypeScript-first schema validation library. This skill covers best practices for runtime validation, schema inference, and error handling.

## Activation Conditions

Use this skill when:

- Validating user input
- Validating API request/response bodies
- Creating type-safe schemas
- Handling validation errors gracefully

## Key Patterns and Practices

### Basic Validation

```typescript
import { z } from 'zod';

const userSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  age: z.number().int().min(0).max(150),
});

// Usage
const result = userSchema.safeParse(input);
if (!result.success) {
  console.error(result.error.issues);
  return;
}
const user = result.data; // Type is inferred as { email: string; name: string; age: number }
```

### Parsing Modes

```typescript
// safeParse - returns Result type, never throws
const result = schema.safeParse(data);

// parse - throws on invalid input
try {
  const data = schema.parse(input);
} catch (error) {
  if (error instanceof z.ZodError) {
    console.log(error.issues);
  }
}

// parseAsync - for async validations
const result = await schema.parseAsync(data);
```

### Schema Composition

```typescript
// Object
const baseUser = z.object({ id: z.string().uuid() });
const createUser = baseUser.extend({ email: z.string().email() });
const updateUser = createUser.partial();

// Union
const paymentMethod = z.union([
  z.object({ type: 'credit_card', number: z.string() }),
  z.object({ type: 'bank_transfer', iban: z.string() }),
]);

// Discriminated Union
const httpStatus = z.discriminatedUnion('ok', [
  z.object({ ok: true, value: z.any() }),
  z.object({ ok: false, error: z.string() }),
]);
```

### Custom Validation

```typescript
const emailSchema = z
  .string()
  .email()
  .refine((email) => !email.includes('throwaway.com'), {
    message: 'Throwaway emails not allowed',
  });

// Transformations
const stringToNumber = z
  .string()
  .regex(/^\d+(\.\d+)?$/)
  .transform((str) => parseFloat(str));
```

### Error Handling

```typescript
const result = schema.safeParse(data);
if (!result.success) {
  for (const issue of result.error.issues) {
    console.log(`${issue.path.join('.')}: ${issue.message}`);
  }
}
```

## Common Mistakes to Avoid

- Do not use `.any()` unless absolutely necessary
- Avoid nested objects without proper validation
- Use `.refine()` instead of custom validators when possible
- Do not modify parsed data directly

## Related Skills

- `typescript` - Type inference
- `fastify` - Integration with Fastify
- `postgres-patterns` - Database validation

---

\*This skill was adapted from Claude Code Skills by Michael (@Michae2xl).
