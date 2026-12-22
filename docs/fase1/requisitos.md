# Documento de Requisitos — Elazull Checkout ZEC Blindado

**Versão:** 1.0  
**Fase:** Fase 1 — Especificação e Requisitos  
**Idioma do documento:** Português do Brasil  
**Idioma do código:** Inglês

---

## 1. Requisitos Funcionais (RF)

Cada requisito tem um ID, descrição, prioridade e critério de aceite testável.

| ID     | Descrição                                                                                                                   | Prioridade  | Critério de Aceite                                                                                     |
| ------ | --------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------ |
| RF-001 | O comerciante deve conseguir criar um invoice com valor, moeda de recebimento (USDC/USDT/BNB) e expiração.                  | Obrigatório | POST /invoices retorna 201 com invoiceId, endereço ZEC gerado, QR code e prazo de expiração.           |
| RF-002 | O comerciante deve conseguir listar seus invoices com status e valores.                                                     | Obrigatório | GET /invoices retorna array paginado com id, status, valorZEC, valorStable, createdAt, expiresAt.      |
| RF-003 | O comerciante deve conseguir consultar um invoice pelo ID.                                                                  | Obrigatório | GET /invoices/:id retorna 200 com dados completos ou 404 se não existir.                               |
| RF-004 | O sistema deve gerar um endereço ZEC shielded único por invoice via zkool_graphql.                                          | Obrigatório | Cada invoice tem um endereço ZEC distinto vinculado ao idAccount do merchant.                          |
| RF-005 | O sistema deve detectar pagamento na mempool via subscription events do zkool_graphql.                                      | Obrigatório | Quando um tx com valor >= esperado chega ao endereço do invoice, o estado muda para PAYMENT_DETECTED.  |
| RF-006 | O sistema deve contar confirmações on-chain e avançar o estado para CONFIRMING.                                             | Obrigatório | Após N confirmações (configurável, padrão 10 para ZEC), o estado muda para PAID.                       |
| RF-007 | O sistema deve detectar pagamento de valor inferior ao esperado e marcar como UNDERPAID.                                    | Obrigatório | Se valor recebido < valor esperado (fora tolerância), estado = UNDERPAID e notificação enviada.        |
| RF-008 | O sistema deve detectar pagamento de valor superior ao esperado e marcar como OVERPAID.                                     | Obrigatório | Se valor recebido > valor esperado (fora tolerância), estado = OVERPAID e notificação enviada.         |
| RF-009 | O sistema deve expirar invoices não pagos após o prazo definido.                                                            | Obrigatório | Invoices com expiresAt < now() e status != PAID/SETTLED mudam para EXPIRED.                            |
| RF-010 | O comerciante deve receber notificação em tempo real na interface (SSE/WebSocket) sobre mudança de status.                  | Obrigatório | Interface recebe evento com novo status dentro de 5s após a mudança no backend.                        |
| RF-011 | O sistema deve enviar webhook assinado (HMAC) para o comerciante a cada mudança de status.                                  | Obrigatório | Webhook inclui HMAC-SHA256 do corpo, timestamp e é reenviado com backoff em caso de falha.             |
| RF-012 | O sistema deve iniciar liquidação ZEC → stablecoin/BNB via adapter (NEAR Intents/1Click) quando o pagamento for confirmado. | Obrigatório | Após estado PAID, a fatura entra em SETTLEMENT_PENDING e depois SETTLED ou FAILED.                     |
| RF-013 | O contrato de recibo na BSC testnet deve emitir um recibo verificável on-chain por pagamento.                               | Obrigatório | Contrato emite evento PaymentReceived com invoiceId, valor, endereço comprador (hash), timestamp.      |
| RF-014 | O comprador deve visualizar o status do pagamento em tempo real via QR code/link público.                                   | Obrigatório | Página pública /checkout/:invoiceId mostra status atualizado sem autenticação.                         |
| RF-015 | Todas as operações de criação de pagamento devem ser idempotentes (idempotency key).                                        | Obrigatório | Mesma idempotency key retorna o mesmo invoice sem duplicar.                                            |
| RF-016 | O operador deve consultar eventos append-only de uma invoice.                                                               | Obrigatório | GET /invoices/:id/events retorna lista ordenada de eventos com tipo, payload e timestamp.              |
| RF-017 | O comerciante deve configurar webhook URL e segredo HMAC por endpoint.                                                      | Obrigatório | POST /webhooks configura URL e segredo; GET /webhooks lista configurações ativas.                      |
| RF-018 | O sistema deve validar variáveis de ambiente obrigatórias no boot e recusar iniciar se faltar alguma.                       | Obrigatório | Aplicação encerra com erro se ZKOOL_GRAPHQL_URL, DATABASE_URL, WEBHOOK_SECRET etc. estiverem ausentes. |

| ID     | Descrição                                                                                                   | Prioridade | Critério de Aceite                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| RF-019 | O sistema deve permitir cancelamento/expiração manual de invoice pelo comerciante.                          | Opcional   | PATCH /invoices/:id/expire muda status para EXPIRED se ainda não pago.                         |
| RF-020 | O dashboard do comerciante deve exibir resumo de invoices por status (pendente, pago, liquidado, expirado). | Opcional   | GET /dashboard/summary retorna contagem e valores agrupados por status.                        |
| RF-021 | O sistema deve suportar reprocessamento de webhook falhado com limite máximo de tentativas.                 | Opcional   | Webhook com falha é reenviado até 5 vezes com backoff exponencial; depois entra em fila morta. |

---

## 2. Requisitos Não Funcionais (RNF)

| ID      | Descrição                                       | Métrica / Critério                                                                                                               |
| ------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| RNF-001 | TypeScript estrito em todo o código.            | `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`; zero uso de `any` sem justificativa. |
| RNF-002 | Toda entrada externa validada com Zod.          | 100% dos endpoints HTTP, webhooks e subscriptions GraphQL usam schema Zod de runtime.                                            |
| RNF-003 | Nenhum dado sensível em logs ou on-chain.       | Logs JSON sem chaves privadas, seeds, endereços completos de pagamento quando não necessário.                                    |
| RNF-004 | Webhooks assinados com HMAC-SHA256 e timestamp. | Assinatura verificada em tempo constante; rejeição fora de janela de 5 minutos (replay).                                         |
| RNF-005 | Rate limiting em endpoints públicos de criação. | Máximo 100 requisições/minuto por IP para POST /invoices.                                                                        |
| RNF-006 | Containers com usuário não-root.                | Dockerfile define USER não-root; healthcheck configurado.                                                                        |
| RNF-007 | Banco de dados com índices e restrições.        | Tabelas invoices, payments, events, webhooks, idempotency_keys com chaves primárias, índices e foreign keys.                     |
| RNF-008 | Cobertura de testes ≥ 80% nos pacotes críticos. | Vitest com cobertura; packages/api, packages/shared, packages/settlement.                                                        |
| RNF-009 | Zero falhas intermitentes em 10 execuções CI.   | Pipeline GitHub Actions passa 10x consecutivas sem flaky.                                                                        |
| RNF-010 | Notificação em tempo real ≤ 5s.                 | Da mudança de estado no backend até a entrega na interface/webhook.                                                              |
| RNF-011 | Apenas testnet/regtest durante desenvolvimento. | Nenhum mainnet ou valor real sem autorização explícita.                                                                          |

---

## 3. Histórias de Usuário

### Comerciante

**US-001** — Como comerciante, quero criar um invoice para receber pagamento em ZEC blindado, para que meu cliente possa pagar sem expor seus dados.  
Critérios: Preenho valor, moeda de recebimento e expiração; recebo endereço ZEC, QR code e link de pagamento.

**US-002** — Como comerciante, quero acompanhar o status dos meus invoices em tempo real, para saber quando um pagamento foi detectado, confirmado ou liquidado.  
Critérios: Dashboard mostra status atualizado via SSE/WebSocket sem refresh manual.

**US-003** — Como comerciante, quero receber webhooks assinados quando o status de um invoice mudar, para integrar com meu sistema interno.  
Critérios: Webhook inclui HMAC, timestamp e payload com novo status; reenviado automaticamente em caso de falha.

**US-004** — Como comerciante, quero consultar o histórico de eventos de um invoice, para auditoria e conciliação.  
Critérios: Lista ordenada de eventos (criado, pagamento detectado, confirmado, expirado, liquidado) com timestamps.

### Comprador

**US-005** — Como comprador, quero escanear um QR code ou copiar um endereço ZEC para pagar um invoice, sem criar conta ou expor minha carteira completa.  
Critérios: Página pública mostra endereço ZEC, valor, QR code e status do pagamento em tempo real.

**US-006** — Como comprador, quero receber confirmação de que meu pagamento foi detectado e confirmado, para saber que o comerciante foi notificado.  
Critérios: Interface mostra transição mempool → confirmações → pago, com recibo on-chain verificável.

### Operador

**US-007** — Como operador, quero verificar se o zkool_graphql está saudável, para garantir que pagamentos estão sendo detectados.  
Critérios: GET /health retorna 200 com status do zkool_graphql, banco e adapter de liquidação.

**US-008** — Como operador, quero configurar rotas de webhook e segredos HMAC, para controlar quem recebe notificações.  
Critérios: API permite cadastrar, listar e remover configurações de webhook por merchant.

---

## 4. Máquina de Estados do Invoice

### Diagrama Mermaid

```mermaid
stateDiagram-v2
    [*] --> CREATED: merchant cria invoice

    CREATED --> AWAITING_PAYMENT: endereço ZEC gerado, invoice ativo
    AWAITING_PAYMENT --> PAYMENT_DETECTED: tx na mempool com valor >= esperado
    AWAITING_PAYMENT --> EXPIRED: expiresAt atingido sem pagamento

    PAYMENT_DETECTED --> CONFIRMING: primeira confirmação on-chain
    PAYMENT_DETECTED --> UNDERPAID: valor < esperado (fora tolerância)
    PAYMENT_DETECTED --> OVERPAID: valor > esperado (fora tolerância)

    CONFIRMING --> PAID: N confirmações atingidas (padrão 10)
    CONFIRMING --> UNDERPAID: valor insuficiente detectado após confirmações

    UNDERPAID --> PAID: complemento de pagamento recebido
    UNDERPAID --> EXPIRED: expiresAt atingido

    OVERPAID --> PAID: valor excedente aceito (política do merchant)
    OVERPAID --> EXPIRED: expiresAt atingido

    PAID --> SETTLEMENT_PENDING: liquidação ZEC → stablecoin iniciada
    PAID --> FAILED: erro na confirmação ou reprocessamento

    SETTLEMENT_PENDING --> SETTLED: liquidação concluída com sucesso
    SETTLEMENT_PENDING --> FAILED: falha na liquidação após retentativas

    EXPIRED --> [*]: invoice finalizado
    FAILED --> [*]: invoice finalizado
    SETTLED --> [*]: invoice finalizado
    PAID --> [*]: invoice finalizado (sem liquidação)
```

### Tabela de Transições

| Estado Atual         | Evento                    | Estado Destino     | Ação Resultante                                         |
| -------------------- | ------------------------- | ------------------ | ------------------------------------------------------- |
| CREATED              | endereço gerado           | AWAITING_PAYMENT   | Gerar endereço ZEC via zkool_graphql; persistir invoice |
| AWAITING_PAYMENT     | tx mempool detectado      | PAYMENT_DETECTED   | Persistir payment; notificar interface + webhook        |
| AWAITING_PAYMENT     | expiresAt < now()         | EXPIRED            | Marcar como expirado; notificar                         |
| PAYMENT_DETECTED     | 1ª confirmação            | CONFIRMING         | Iniciar contagem de confirmações                        |
| PAYMENT_DETECTED     | valor < esperado          | UNDERPAID          | Notificar divergência de valor                          |
| PAYMENT_DETECTED     | valor > esperado          | OVERPAID           | Notificar divergência de valor                          |
| CONFIRMING           | N confirmações            | PAID               | Disparar liquidação via adapter; notificar              |
| CONFIRMING           | valor insuficiente        | UNDERPAID          | Notificar divergência                                   |
| UNDERPAID            | complemento recebido      | PAID               | Atualizar valor total; notificar                        |
| UNDERPAID            | expiresAt < now()         | EXPIRED            | Marcar como expirado                                    |
| OVERPAID             | merchant aceita excedente | PAID               | Processar valor total; notificar                        |
| OVERPAID             | expiresAt < now()         | EXPIRED            | Marcar como expirado                                    |
| PAID                 | iniciar liquidação        | SETTLEMENT_PENDING | Chamar adapter NEAR Intents/1Click                      |
| PAID                 | erro crítico              | FAILED             | Notificar falha; merchant pode retry                    |
| SETTLEMENT_PENDING   | liquidação OK             | SETTLED            | Emitir recibo on-chain (BSC testnet); notificar         |
| SETTLEMENT_PENDING   | falha liquidação          | FAILED             | Notificar falha de liquidação                           |
| QUALQUER (não final) | cancelamento manual       | EXPIRED            | Apenas se não pago                                      |

### Estados Terminais (órfãos não permitidos)

- EXPIRED, FAILED, SETTLED são terminais. Nenhuma transição sai deles.

---

## 5. Catálogo de Eventos de Notificação

| Tipo                 | Payload                                                        | Canal                       | Regra de Entrega              |
| -------------------- | -------------------------------------------------------------- | --------------------------- | ----------------------------- |
| `invoice.created`    | { invoiceId, merchantId, valorZEC, enderecoZEC, expiresAt }    | Interface (SSE/WS), Webhook | Imediato após criação         |
| `payment.detected`   | { invoiceId, txid, valorRecebido, status: "PAYMENT_DETECTED" } | Interface, Webhook          | Imediato ao detectar mempool  |
| `payment.confirming` | { invoiceId, confirmacoes, confirmacoesNecessarias }           | Interface                   | A cada novo bloco             |
| `payment.paid`       | { invoiceId, txid, valorTotal, status: "PAID" }                | Interface, Webhook          | Após N confirmações           |
| `payment.underpaid`  | { invoiceId, valorEsperado, valorRecebido, diferenca }         | Interface, Webhook          | Imediato ao detectar          |
| `payment.overpaid`   | { invoiceId, valorEsperado, valorRecebido, diferenca }         | Interface, Webhook          | Imediato ao detectar          |
| `invoice.expired`    | { invoiceId, expiresAt }                                       | Interface, Webhook          | Quando expiresAt atingido     |
| `settlement.pending` | { invoiceId, swapId, origemAsset, destinoAsset }               | Interface, Webhook          | Ao iniciar liquidação         |
| `settlement.settled` | { invoiceId, swapId, txHashBSC, reciboContrato }               | Interface, Webhook          | Após liquidação concluída     |
| `settlement.failed`  | { invoiceId, swapId, erro, retryPossivel }                     | Interface, Webhook          | Após falha definitiva         |
| `invoice.failed`     | { invoiceId, erro }                                            | Interface, Webhook          | Erro crítico no processamento |

---

## 6. Regras de Negócio

| ID     | Regra                  | Detalhe                                                                                                                   |
| ------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| BN-001 | Expiração do invoice   | Prazo padrão: 24 horas. Configurável por merchant (mínimo 1h, máximo 30 dias).                                            |
| BN-002 | Tolerância de valor    | ±1% do valor esperado. Fora disso: UNDERPAID ou OVERPAID.                                                                 |
| BN-003 | Confirmações exigidas  | 10 confirmações ZEC (padrão). Configurável por merchant.                                                                  |
| BN-004 | Idempotência           | Chave de idempotência obrigatória em POST /invoices e webhooks. Mesma chave = mesmo resultado.                            |
| BN-005 | Reprocessamento        | Webhook falhado é reenviado até 5 vezes com backoff exponencial (1s, 2s, 4s, 8s, 16s). Depois: fila morta.                |
| BN-006 | Detecção de pagamento  | Apenas txs para o endereço ZEC gerado para aquela invoice são considerados.                                               |
| BN-007 | Mempool vs confirmação | Pagamento na mempool = PAYMENT_DETECTED. Somente após confirmações on-chain = PAID.                                       |
| BN-008 | Liquidação             | Iniciada automaticamente após PAID. Usa adapter NEAR Intents/1Click. Pode falhar e entrar em SETTLEMENT_PENDING → FAILED. |
| BN-009 | Recibo on-chain        | Emitido apenas quando SETTLED. Contrato na BSC testnet. Dados pessoais do comprador nunca vão on-chain.                   |
| BN-010 | Dados pessoais         | Nenhum dado pessoal do comprador é coletado ou armazenado. Apenas hash do endereço ZEC (se fornecido).                    |

---

## 7. Escopo do MVP e Fora do Escopo

### Incluído no MVP

- Criação, listagem e consulta de invoices
- Geração de endereço ZEC shielded por invoice
- Detecção de pagamento via mempool (subscription)
- Contagem de confirmações e transição para PAID
- Detecção de underpaid/overpaid
- Expiração automática de invoices
- Notificações em tempo real (SSE/WebSocket) na interface
- Webhooks assinados (HMAC) com retentativa
- Liquidação ZEC → stablecoin via adapter (NEAR Intents/1Click)
- Contrato de recibo na BSC testnet (testes + deploy documentado)
- Checkout público do comprador (QR code, status tempo real)
- Dashboard do comerciante (lista de invoices, status, eventos)
- Infra completa: Docker Compose (API + web + PostgreSQL + zkool_graphql regtest), GitHub Actions

### Fora do Escopo MVP (Roadmap Pós-Hackathon)

- Prova de pagamento verificável por terceiro sem revelar carteira (S9 stretch)
- Suporte a múltiplas moedas de recebimento além de USDC/USDT/BNB
- FROST/multisig para contas de merchant
- App mobile nativo
- Mainnet BSC e ZEC (apenas testnet/regtest durante dev)
- KYC/AML para comerciantes
- Split de pagamento entre múltiplos recipients
- Reembolso automático de underpayments

---

## 8. Critérios de Aceite da Fase 1 (Gate)

- [ ] Todo requisito tem ID único (RF-001..., RNF-001..., BN-001...)
- [ ] Todo requisito tem critério de aceite testável
- [ ] Máquina de estados não tem estados órfãos nem transições ambíguas
- [ ] Estados mínimos presentes: CREATED, AWAITING_PAYMENT, PAYMENT_DETECTED, CONFIRMING, PAID, SETTLEMENT_PENDING, SETTLED, UNDERPAID, OVERPAID, EXPIRED, FAILED
- [ ] Catálogo de eventos tem tipo, payload, canal e regra de entrega
- [ ] Escopo do MVP cabe no prazo do hackathon (15/12/2026 a 15/01/2027)
- [ ] Lista explícita do que fica fora (roadmap)

---

**STATUS: PRONTO PARA GATE**

**Pergunta de aprovação:** Você aprova o escopo e requisitos da Fase 1 para que prossigamos para a **FASE 2: Arquitetura e Modelagem de Ameaças**?
