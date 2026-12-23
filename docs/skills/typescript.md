# Skill: typescript

## Purpose

TypeScript is a typed superset of JavaScript. This skill covers best practices for TypeScript development including strict typing, generics, utility types, and TypeScript configuration.

## Activation Conditions

Use this skill when:

- Building TypeScript applications
- Needing type safety
- Working with complex types
- Configuring TypeScript compiler options

## Key Patterns and Practices

### Strict Mode Configuration

Always use strict mode in tsconfig.json:

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true,
    "noImplicitThis": true,
    "alwaysStrict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

### Type Guards and Predicates

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function isSuccess<T, E>(result: Result<T, E>): result is { ok: true; value: T } {
  return result.ok === true;
}

// Usage
const result = getData();
if (isSuccess(result)) {
  console.log(result.value); // TypeScript knows it's T
}
```

### Utility Types

```typescript
// Partial - all properties optional
type UpdateUser = Partial<User>;

// Pick - select specific properties
type UserEmail = Pick<User, 'email'>;

// Omit - exclude specific properties
type UserWithoutId = Omit<User, 'id'>;

// Record - create object type with specific keys
type UserEmails = Record<string, UserEmail>;

// Required - make all properties required
type CompleteUser = Required<User>;
```

### Module Augmentation

```typescript
declare module 'fastify' {
  interface FastifyInstance {
    db: Pool;
    config: AppConfig;
  }
}
```

## Common Mistakes to Avoid

- Do not use `any` type - use `unknown` instead
- Avoid `as` type assertions - use proper validation
- Do not use loose typing in function signatures
- Always export types explicitly

## Related Skills

- `zod` - Runtime validation
- `eslint` - Type checking rules
- `nodejs` - Runtime execution

---

\*This skill was adapted from Claude Code Skills by Michael (@Michae2xl).
