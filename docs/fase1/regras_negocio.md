# Regras de Negócio — Elazull

**Versão:** 1.0  
**Fase:** Fase 1 — Especificação e Requisitos  
**Idioma:** Português do Brasil

---

## Regras

| ID     | Regra                       | Detalhe                                                                                                                                    |
| ------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| BN-001 | Expiração do invoice        | Prazo padrão: 24 horas. Configurável por merchant (mínimo 1 hora, máximo 30 dias).                                                         |
| BN-002 | Tolerância de valor         | ±1% do valor esperado. Fora desse intervalo: UNDERPAID ou OVERPAID.                                                                        |
| BN-003 | Confirmações exigidas       | 10 confirmações ZEC (padrão). Configurável por merchant.                                                                                   |
| BN-004 | Idempotência                | Chave de idempotência obrigatória em POST /invoices e webhooks. Mesma chave = mesmo resultado, sem duplicar.                               |
| BN-005 | Reprocessamento de webhook  | Webhook falhado é reenviado até 5 vezes com backoff exponencial (1s, 2s, 4s, 8s, 16s). Após 5 falhas: fila morta.                          |
| BN-006 | Detecção de pagamento       | Apenas transações para o endereço ZEC gerado especificamente para aquela invoice são consideradas válidas.                                 |
| BN-007 | Mempool vs confirmação      | Pagamento na mempool = PAYMENT_DETECTED. Somente após confirmações on-chain = PAID.                                                        |
| BN-008 | Liquidação automática       | Iniciada automaticamente após PAID. Usa adapter NEAR Intents/1Click. Pode falhar e transitar para SETTLEMENT_PENDING → FAILED.             |
| BN-009 | Recibo on-chain             | Emitido apenas quando status = SETTLED. Contrato na BSC testnet. Dados pessoais do comprador nunca são armazenados on-chain.               |
| BN-010 | Dados pessoais do comprador | Nenhum dado pessoal do comprador é coletado ou armazenado. Apenas o hash do endereço ZEC (se fornecido pelo comprador) pode ser associado. |
| BN-011 | Valor mínimo                | Não há valor mínimo imposto pelo sistema; o merchant define.                                                                               |
| BN-012 | Moedas de recebimento       | USDC, USDT e BNB na BSC testnet. Outras moedas via roadmap.                                                                                |
