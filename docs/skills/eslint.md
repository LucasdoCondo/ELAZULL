# Skill: eslint

## Purpose

ESLint configuration and best practices for TypeScript/JavaScript projects. This skill covers linting rules, auto-fixes, and project-wide configuration.

## Activation Conditions

Use this skill when:

- Setting up ESLint for a new project
- Fixing linting errors
- Configuring TypeScript ESLint rules
- Creating shareable ESLint configs

## Key Patterns and Practices

### Basic Configuration

```typescript
// eslint.config.mjs
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.es2021,
      },
    },
    rules: {
      // Custom rules
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
];
```

### Type Safety Rules

```typescript
// Recommended TypeScript rules
{
  '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
  '@typescript-eslint/no-inferrable-types': 'error',
  '@typescript-eslint/no-unnecessary-type-assertion': 'error',
  '@typescript-eslint/no-explicit-any': 'warn',
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  '@typescript-eslint/consistent-type-assertions': 'off', // Allow for Fastify generic limitations
}
```

### Disable Comments

```typescript
// File-level disable (use sparingly)
/* eslint-disable @typescript-eslint/consistent-type-assertions */

// Line-level disable
// eslint-disable-next-line @typescript-eslint/no-unsafe-call
const result = someUntypedValue as unknown as MyType;

// Block-level disable
/* eslint-disable-next-line no-console */
console.log('Debug info');
```

### Common Patterns

```typescript
// Unused variable pattern
function handler(req, _reply) {
  void _reply; // Mark as intentionally unused
}

// Cast for library limitations
const params = req.params as unknown as QueryParams;
// eslint-disable-next-line @typescript-eslint/consistent-type-assertions
```

### Auto-fix Commands

```bash
# Fix all auto-fixable issues
pnpm eslint . --fix

# Fix and format
pnpm eslint . --fix && pnpm prettier --write .
```

## Common Mistakes to Avoid

- Do not disable all rules globally
- Use inline disables instead of file-level disables
- Do not use `any` type - use `unknown` instead
- Keep eslint-disable comments to minimum

## Related Skills

- `typescript` - Type checking
- `prettier` - Code formatting

---

\*This skill was adapted from Claude Code Skills by Michael (@Michae2xl).
