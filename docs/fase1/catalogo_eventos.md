# Catálogo de Eventos de Notificação — Elazull

**Versão:** 1.0  
**Fase:** Fase 1 — Especificação e Requisitos  
**Idioma:** Português do Brasil

---

## Catálogo

| Tipo                 | Payload (exemplo)                                                             | Canal                              | Regra de Entrega                        |
| -------------------- | ----------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------- |
| `invoice.created`    | `{ invoiceId, merchantId, valorZEC, enderecoZEC, expiresAt }`                 | Interface (SSE/WebSocket), Webhook | Imediato após criação do invoice        |
| `payment.detected`   | `{ invoiceId, txid, valorRecebido, enderecoZEC, status: "PAYMENT_DETECTED" }` | Interface, Webhook                 | Imediato ao detectar tx na mempool      |
| `payment.confirming` | `{ invoiceId, confirmacoes, confirmacoesNecessarias }`                        | Interface                          | A cada novo bloco até atingir N         |
| `payment.paid`       | `{ invoiceId, txid, valorTotal, status: "PAID" }`                             | Interface, Webhook                 | Após N confirmações on-chain            |
| `payment.underpaid`  | `{ invoiceId, valorEsperado, valorRecebido, diferenca }`                      | Interface, Webhook                 | Imediato ao detectar valor insuficiente |
| `payment.overpaid`   | `{ invoiceId, valorEsperado, valorRecebido, diferenca }`                      | Interface, Webhook                 | Imediato ao detectar valor excedente    |
| `invoice.expired`    | `{ invoiceId, expiresAt }`                                                    | Interface, Webhook                 | Quando expiresAt atingido sem pagamento |
| `settlement.pending` | `{ invoiceId, swapId, origemAsset, destinoAsset, valor }`                     | Interface, Webhook                 | Ao iniciar liquidação via adapter       |
| `settlement.settled` | `{ invoiceId, swapId, txHashBSC, reciboContrato, valorLiquidado }`            | Interface, Webhook                 | Após liquidação concluída               |
| `settlement.failed`  | `{ invoiceId, swapId, erro, retryPossivel }`                                  | Interface, Webhook                 | Após falha definitiva de liquidação     |
| `invoice.failed`     | `{ invoiceId, erro, codigo }`                                                 | Interface, Webhook                 | Erro crítico no processamento           |

## Canais

| Canal                     | Descrição                                         | Autenticação                                             |
| ------------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| Interface (SSE/WebSocket) | Notificação em tempo real no dashboard e checkout | Sessão JWT do merchant; público para checkout            |
| Webhook                   | HTTP POST assinado com HMAC-SHA256                | Segredo HMAC por endpoint; timestamp + replay protection |
| Log                       | Log estruturado JSON internos                     | Apenas operador, sem dados sensíveis                     |

## Regras de Entrega

- **Tempo máximo:** notificação entregue ≤ 5s após mudança de estado no backend.
- **Webhook retry:** até 5 tentativas com backoff exponencial (1s, 2s, 4s, 8s, 16s). Depois: fila morta.
- **Idempotência:** cada webhook inclui `eventId`; o receptor deve ignorar duplicatas.
- **Ordem:** eventos de uma mesma invoice são entregues em ordem cronológica (best effort).
