# Skill: api-design

## Purpose

REST API design patterns for Elazull checkout privado de ZEC na BSC. This skill covers resource naming, status codes, error responses, and state machine patterns for our specific use case.

## Activation Conditions

Use this skill when:

- Designing new API endpoints
- Modifying existing invoice routes
- Adding webhook handlers
- Implementing settlement flows
- Planning API versioning

## Key Patterns and Practices

### Resource Design for Elazull

```
# Invoice resource
GET    /invoices                    # List invoices (paginated)
POST   /invoices                    # Create new invoice
GET    /invoices/:id               # Get specific invoice
POST   /invoices/:id/expire        # Expire invoice manually

# Webhook endpoints
POST   /webhooks/zkool             # Receive zkool events

# Swap/Trade endpoints
POST   /swaps                       # Initiate currency swap
GET    /swaps/:id/status           # Check swap status
POST   /swaps/:id/notify           # Notify payment received

# Metrics endpoints
GET    /metrics                     # Prometheus metrics
GET    /metrics/json                # JSON metrics for dashboards

# Health endpoints
GET    /health                      # Service health check
```

### Invoice State Machine

```typescript
type InvoiceStatus =
  | 'CREATED' // Invoice just created
  | 'AWAITING_PAYMENT' // Waiting for ZEC payment
  | 'PAYMENT_DETECTED' // Payment detected, under review
  | 'CONFIRMING' // Waiting for confirmations
  | 'PAID' // Payment confirmed
  | 'SETTLEMENT_PENDING' // Ready for ZEC -> USDC/BNB swap
  | 'SETTLED' // Swap completed
  | 'EXPIRED' // Payment timeout
  | 'UNDERPAID' // Payment less than required
  | 'OVERPAID' // Payment more than required
  | 'FAILED'; // Payment failed

// State transitions are managed by the InvoiceService
```

### HTTP Status Codes (Use consistently)

```typescript
// Success
200 OK                    // GET, PUT, PATCH (with body)
201 Created               // POST (resource created)
204 No Content            // DELETE, PUT (no body)

// Client Errors
400 Bad Request           // Validation failure
401 Unauthorized          // Missing/invalid auth
403 Forbidden             // Auth but not authorized
404 Not Found             // Resource doesn't exist
409 Conflict              // State conflict (e.g., expired invoice)
422 Unprocessable Entity  // Valid JSON, invalid data
429 Too Many Requests     // Rate limit

// Server Errors
500 Internal Server Error   // Unexpected failure
502 Bad Gateway             // Upstream zkool failure
503 Service Unavailable     // Temporary overload
```

### Error Response Format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "amountZec",
        "message": "Invalid amount format"
      }
    ]
  }
}
```

### Request Validation with Zod

```typescript
const createInvoiceBodySchema = z.object({
  amountZec: z.string().regex(/^\d+(\.\d+)?$/),
  currencyTarget: z.enum(['USDC', 'USDT', 'BNB']),
  amountTarget: z.string().regex(/^\d+(\.\d+)?$/),
  expiresInSeconds: z
    .number()
    .int()
    .min(3600)
    .default(24 * 3600),
  confirmationsRequired: z.number().int().min(1).default(10),
});
```

### Pagination Pattern

```typescript
// Query params
const paramsSchema = z.object({
  merchantId: z.string(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});

// Response
{
  "data": [...],
  "meta": {
    "total": 142,
    "limit": 20,
    "offset": 0
  }
}
```

## Common Mistakes to Avoid

- Do not use 200 for all responses
- Use proper HTTP methods
- Validate all inputs at the schema level
- Return meaningful error codes
- Do not leak internal details in errors

## Related Skills

- `fastify` - Framework implementation
- `zod` - Schema validation
- `typescript` - Type safety

---

\*This skill was adapted from Claude Code Skills by Michael (@Michae2xl).
