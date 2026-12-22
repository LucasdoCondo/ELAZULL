# Histórias de Usuário — Elazull

**Versão:** 1.0  
**Fase:** Fase 1 — Especificação e Requisitos  
**Idioma:** Português do Brasil

---

## Comerciante

### US-001 — Criar invoice para receber ZEC blindado

**Como** comerciante,  
**quero** criar um invoice com valor, moeda de recebimento (USDC/USDT/BNB) e expiração,  
**para que** meu cliente possa pagar em ZEC blindado sem expor seus dados pessoais.

**Critérios de aceite:**

- [ ] Preencho valor, moeda de recebimento e prazo de expiração.
- [ ] Recebo invoiceId, endereço ZEC shielded gerado, QR code e link de pagamento público.
- [ ] O endereço ZEC é único para este invoice.
- [ ] O invoice inicia no estado CREATED e passa para AWAITING_PAYMENT após geração do endereço.

### US-002 — Acompanhar status em tempo real

**Como** comerciante,  
**quero** acompanhar o status dos meus invoices em tempo real no dashboard,  
**para que** saiba quando um pagamento foi detectado, confirmado ou liquidado sem precisar atualizar a página.

**Critérios de aceite:**

- [ ] O dashboard exibe status atualizado via SSE/WebSocket.
- [ ] As transições de estado são refletidas em ≤ 5 segundos.
- [ ] Estados visíveis: aguardando pagamento, pagamento detectado, confirmando, pago, liquidando, liquidado, expirado, falhou.

### US-003 — Receber webhooks assinados

**Como** comerciante,  
**quero** receber webhooks assinados com HMAC quando o status de um invoice mudar,  
**para que** possa integrar com meu sistema interno de forma segura.

**Critérios de aceite:**

- [ ] Cada webhook inclui HMAC-SHA256 do corpo e timestamp.
- [ ] Assinatura é verificada em tempo constante.
- [ ] Mensagens fora da janela de tempo (5 min) são rejeitadas (proteção contra replay).
- [ ] Webhooks falhados são reenviados com backoff exponencial (até 5 tentativas).

### US-004 — Consultar histórico de eventos

**Como** comerciante,  
**quero** consultar o histórico completo de eventos de um invoice,  
**para que** possa fazer auditoria e conciliação financeira.

**Critérios de aceite:**

- [ ] Lista ordenada de eventos: criado, pagamento detectado, confirmando, pago, liquidando, liquidado, expirado, falhou.
- [ ] Cada evento tem tipo, payload e timestamp.
- [ ] Endpoint: GET /invoices/:id/events.

---

## Comprador

### US-005 — Pagar invoice via QR code

**Como** comprador,  
**quero** escanear um QR code ou copiar um endereço ZEC para pagar um invoice,  
**sem** criar conta ou expor o restante da minha carteira ZEC.

**Critérios de aceite:**

- [ ] Página pública /checkout/:invoiceId exibe endereço ZEC, valor, QR code e prazo.
- [ ] Não é necessário autenticação para visualizar a página de checkout.
- [ ] Nenhum dado pessoal do comprador é coletado.

### US-006 — Receber confirmação de pagamento

**Como** comprador,  
**quero** ver o status do meu pagamento mudar em tempo real (mempool → confirmações → pago),  
**para que** saiba que o comerciante foi notificado e o recibo será emitido.

**Critérios de aceite:**

- [ ] Interface mostra transição: aguardando → pagamento detectado → confirmando → pago.
- [ ] Recibo on-chain verificável é exibido após liquidação (contrato BSC testnet).
- [ ] Nenhum dado da carteira do comprador é exposto on-chain.

---

## Operador

### US-007 — Verificar saúde do sistema

**Como** operador,  
**quero** consultar um endpoint de saúde que informe se zkool_graphql, banco e adapter de liquidação estão operacionais,  
**para que** possa detectar problemas na detecção de pagamentos.

**Critérios de aceite:**

- [ ] GET /health retorna 200 com status de cada dependência.
- [ ] Endpoint não requer autenticação (health check público).

### US-008 — Configurar webhooks

**Como** operador,  
**quero** cadastrar, listar e remover URLs de webhook e segredos HMAC por merchant,  
**para que** controlo quem recebe notificações de mudança de status.

**Critérios de aceite:**

- [ ] POST /webhooks cadastra URL e segredo HMAC.
- [ ] GET /webhooks lista configurações ativas.
- [ ] DELETE /webhooks/:id remove uma configuração.
- [ ] Apenas o merchant dono pode gerenciar seus próprios webhooks (autorização por recurso).
