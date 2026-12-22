# Escopo do MVP e Roadmap — Elazull

**Versão:** 1.0  
**Fase:** Fase 1 — Especificação e Requisitos  
**Idioma:** Português do Brasil

---

## Incluído no MVP

| Item                    | Descrição                                                                       |
| ----------------------- | ------------------------------------------------------------------------------- |
| Criação de invoice      | POST /invoices com valor, moeda de recebimento, expiração                       |
| Listagem e consulta     | GET /invoices (paginado), GET /invoices/:id                                     |
| Geração de endereço ZEC | Endereço shielded único por invoice via zkool_graphql                           |
| Detecção mempool        | Subscription `events(idAccount)` detecta tx na mempool                          |
| Confirmações            | Contagem on-chain até N (padrão 10), transição para PAID                        |
| Underpaid/Overpaid      | Detecção de divergência de valor com notificação                                |
| Expiração automática    | Invoices expirados após expiresAt                                               |
| Notificações tempo real | SSE/WebSocket na interface, ≤ 5s                                                |
| Webhooks assinados      | HMAC-SHA256, timestamp, replay protection, retry com backoff                    |
| Liquidação              | Adapter NEAR Intents/1Click: ZEC → USDC/USDT/BNB                                |
| Contrato de recibo      | Solidity na BSC testnet, evento PaymentReceived, testes                         |
| Checkout comprador      | Página pública com QR code, status tempo real                                   |
| Dashboard merchant      | Lista de invoices, status, eventos, configuração webhook                        |
| Infra                   | Docker Compose (API + web + PostgreSQL + zkool_graphql regtest), GitHub Actions |

## Fora do Escopo MVP (Roadmap Pós-Hackathon)

| Item                                                     | Justificativa                                         |
| -------------------------------------------------------- | ----------------------------------------------------- |
| Prova de pagamento verificável por terceiro (S9 stretch) | Requer criptografia adicional; só com aprovação do PO |
| Múltiplas moedas de recebimento                          | Fora do foco inicial (apenas USDC/USDT/BNB)           |
| FROST/multisig para contas de merchant                   | Complexidade criptográfica; pós-hackathon             |
| App mobile nativo                                        | Foco inicial é web                                    |
| Mainnet BSC e ZEC                                        | Apenas testnet/regtest durante desenvolvimento        |
| KYC/AML para comerciantes                                | Não é requisito do MVP                                |
| Split de pagamento entre múltiplos recipients            | Funcionalidade avançada                               |
| Reembolso automático de underpayments                    | Requer lógica adicional de refund                     |

## Critérios de Corte (se houver atraso)

1. Primeiro a cortar: liquidação automática (manter apenas detecção e pagamento manual)
2. Segundo: webhooks (manter apenas notificação via interface)
3. Terceiro: dashboard do merchant (manter apenas API + checkout)

## Prazo

- Submissão HackQuest: 15/12/2026 a 15/01/2027, 23:59 UTC
- Margem de corte priorizada: 20% do tempo para ajustes finais
