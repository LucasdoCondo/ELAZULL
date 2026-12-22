# Modelagem de Ameaças (STRIDE) — Elazull

**Versão:** 1.0
**Fase:** Fase 2 — Arquitetura e Modelagem de Ameaças
**Metodologia:** STRIDE por superfície
**Idioma:** Português do Brasil

Severidade: **A** = Alta, **M** = Média, **B** = Baixa. Toda ameaça de severidade A tem mitigação atribuída a uma fase.

---

## 1. API (apps/api)

| ID     | Ameaça                                                                       | Categoria | Sev.  | Mitigação                                                                                                                                          | Fase   |
| ------ | ---------------------------------------------------------------------------- | --------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| API-01 | Merchant A acessa invoices do merchant B (quebra de autorização por recurso) | S, E      | **A** | Toda query filtra por `merchant_id` do token JWT; teste automatizado explícito de cross-tenant 403; `merchant_id` nunca vem do corpo da requisição | 4 (S1) |
| API-02 | Injeção SQL via parâmetros de listagem/filtros                               | T, I      | **A** | SQL 100% parametrizado (`pg` com placeholders); zero concatenação de string; lint `eslint-plugin-security`                                         | 3      |
| API-03 | Força bruta / abuso de criação de invoices                                   | D         | **A** | `@fastify/rate-limit` por IP e por api-key nos endpoints de criação; limite de corpo de requisição                                                 | 3      |
| API-04 | Enumeração de invoiceIds públicos no checkout                                | I         | M     | Ids são UUID v4 (não sequenciais); checkout expõe apenas campos de status/valor/endereço de pagamento, nunca dados do merchant                     | 4 (S7) |
| API-05 | Dados sensíveis vazando em respostas de erro                                 | I         | M     | Handlers de erro mapeiam exceções para mensagens tipadas; stack trace só em log (não na resposta); `pino` com redação de campos                    | 3      |
| API-06 | CSRF em rotas autenticadas por cookie                                        | S         | M     | Autenticação por `Authorization: Bearer` (não cookie); se sessão cookie for introduzida, `SameSite=Strict` + token anti-CSRF                       | 4      |
| API-07 | Requisições gigantes derrubam o serviço                                      | D         | M     | `bodyLimit` global no Fastify; paginação obrigatória com `limit` máximo                                                                            | 3      |

## 2. Webhooks (saída e entrada de notificação)

| ID    | Ameaça                                                                            | Categoria | Sev.  | Mitigação                                                                                                                                                                         | Fase   |
| ----- | --------------------------------------------------------------------------------- | --------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| WH-01 | Atacante forja webhook para o backend do merchant                                 | S         | **A** | HMAC-SHA256 do corpo bruto com segredo por endpoint; headers `X-Elazull-Signature` + `X-Elazull-Timestamp`                                                                        | 4 (S4) |
| WH-02 | Replay de webhook capturado                                                       | S         | **A** | Timestamp no header; receptor rejeita fora da janela de 5 min; `eventId` único para idempotência do receptor                                                                      | 4 (S4) |
| WH-03 | Timing attack na comparação de assinatura                                         | I         | M     | Comparação em tempo constante (`crypto.timingSafeEqual`)                                                                                                                          | 4 (S4) |
| WH-04 | SSRF: merchant configura URL de webhook interna (169.254.x, localhost, metadados) | I, D      | **A** | Allowlist de esquema (https apenas, exceto localhost em dev); bloqueio de IPs privados/loopback/link-local na resolução DNS (resolvida antes do fetch, double-check pós-redirect) | 4 (S4) |
| WH-05 | Webhook floodeado contra terceiros (amplificação)                                 | D         | M     | Retry com backoff limitado (5 tentativas); rate por endpoint; endpoints verificados (handshake de confirmação no cadastro)                                                        | 4 (S4) |
| WH-06 | Segredo HMAC exposto em log ou listagem                                           | I         | **A** | Segredo exibido uma única vez no cadastro; banco guarda apenas SHA-256; redação em logs                                                                                           | 4 (S4) |

## 3. Frontend (apps/web)

| ID    | Ameaça                                                | Categoria | Sev.  | Mitigação                                                                                                                        | Fase      |
| ----- | ----------------------------------------------------- | --------- | ----- | -------------------------------------------------------------------------------------------------------------------------------- | --------- |
| FE-01 | XSS rouba token JWT do merchant                       | S, T, I   | **A** | React escapa por padrão; zero `dangerouslySetInnerHTML`; CSP estrita (`default-src 'self'`); token em memória (não localStorage) | 4 (S7/S8) |
| FE-02 | Dados do checkout adulterados no navegador            | T         | M     | Nenhuma decisão de valor/recebedor confiada ao frontend; backend valida tudo; o checkout é read-only                             | 4         |
| FE-03 | Cliques no QR code trocam endereço (clipboard hijack) | T         | M     | QR + endereço textual exibidos juntos; comparação visual; instrução de verificação; endereço vem da API autenticada por invoice  | 4 (S7)    |
| FE-04 | Cabeçalhos de segurança ausentes                      | S         | M     | `@fastify/helmet` (HSTS, X-Content-Type-Options, frame-ancestors)                                                                | 3         |

## 4. Contrato de recibo (BSC testnet)

| ID    | Ameaça                                 | Categoria | Sev.  | Mitigação                                                                                                                          | Fase   |
| ----- | -------------------------------------- | --------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------- | ------ |
| SC-01 | Qualquer pessoa emite recibo falso     | S, E      | **A** | Controle de acesso: apenas o signer autorizado (operador) chama `issueReceipt`; `Ownable`/role explícita                           | 4 (S6) |
| SC-02 | Reentrância                            | T         | M     | Sem chamadas externas no fluxo de escrita (registro puro); padrão checks-effects-interactions                                      | 4 (S6) |
| SC-03 | Dados pessoais gravados on-chain       | I         | **A** | Recibo contém apenas: invoiceId (UUID), hash do txid ZEC, valor, timestamp. Zero PII; revisão obrigatória antes do deploy          | 4 (S6) |
| SC-04 | Falsificação de valor do recibo        | S, R      | M     | Valor vem do backend (fonte da verdade do pagamento ZEC confirmado), assinado pela chave do operador; evento emite todos os campos | 4 (S6) |
| SC-05 | Vulnerabilidade de compilador/Solidity | T         | M     | Slither no CI; versão de compilador fixada; sem proxies no MVP                                                                     | 4/6    |

## 5. Integração zkool_graphql

| ID    | Ameaça                                                                | Categoria | Sev.  | Mitigação                                                                                                                                                                                        | Fase   |
| ----- | --------------------------------------------------------------------- | --------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| ZK-01 | Servidor zkool sem JWT em produção permite a qualquer um mover fundos | S, E      | **A** | Em produção: JWT ES256 obrigatório (`--jwt-public-key-file`); `--allow-unauthenticated` só em regtest local; docker-compose de dev usa rede interna sem exposição externa                        | 3      |
| ZK-02 | Comprometimento do banco SQLite da carteira = roubo de seeds          | S, I, E   | **A** | Banco da carteira criptografado (`--db-password-file` via segredo); senha fora do repositório; container com fs read-only exceto volume do banco                                                 | 3      |
| ZK-03 | Evento Tx falso/injetado na subscription                              | S, T      | **A** | Backend **nunca confia** no evento como prova de pagamento: valida txid + valor + recebedor consultando `transactionById`/`notesByAccount` antes de qualquer transição crítica (CONFIRMING/PAID) | 4 (S3) |
| ZK-04 | Queda da subscription perde pagamentos                                | D, R      | M     | Reconexão exponencial + reconciliação: ao reconectar, consulta `unconfirmedByAccount` + `transactionsByAccount(height)` para cobrir o intervalo sem eventos                                      | 4 (S3) |
| ZK-05 | Pagamento duplicado processado duas vezes (reentrega de evento)       | R         | M     | Idempotência `UNIQUE (invoice_id, txid)`; estados terminais rejeitam reprocessamento                                                                                                             | 4 (S3) |
| ZK-06 | Resposta GraphQL maliciosa/malformada (schema mudou)                  | T         | M     | graphql-codegen + validação Zod de runtime em toda resposta antes de uso                                                                                                                         | 4 (S2) |

## 6. Chaves do comerciante / segredos

| ID    | Ameaça                                                 | Categoria | Sev.  | Mitigação                                                                                                                                           | Fase   |
| ----- | ------------------------------------------------------ | --------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| KY-01 | Seed/mnemonico commitado no repositório                | I, E      | **A** | Seeds nunca passam pelo Elazull: a conta do merchant no zkool é criada pelo operador; `.env.example` sem valores reais; gitleaks no pre-commit e CI | 3      |
| KY-02 | Segredos em logs (URL com token, header authorization) | I         | **A** | Logger pino com redact de `authorization`, `apiKey`, `secret`, `seed`; testes de log                                                                | 3      |
| KY-03 | Chave do merchant vazada (plano de incidentes)         | E         | **A** | Rotação: nova conta zkool para o merchant + re-derivação de endereços para invoices abertos; procedimento documentado na Fase 6                     | 6      |
| KY-04 | API key de merchant fraca/reutilizada                  | S         | M     | Geração com `crypto.randomBytes(32)`; exibida uma vez; hash SHA-256 no banco                                                                        | 4 (S1) |

---

## Riscos residuais aceitos (a reavaliar na Fase 6)

| Risco                                              | Justificativa                                                    |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| zkool_graphql em regtest sem JWT no compose de dev | Rede interna do compose, não exposta; produção exige JWT (ZK-01) |
| 1Click sem webhook público                         | Polling no scheduler com intervalo fixo (ADR-003)                |

## Priorização das mitigações severidade A

Todas as ameaças de severidade **A** têm mitigação atribuída: API-01/02/03 (Fase 3–4), WH-01/02/04/06 (Fase 4 S4), FE-01 (Fase 4 S7/S8), SC-01/03 (Fase 4 S6), ZK-01/02/03 (Fase 3–4), KY-01/02 (Fase 3), KY-03 (Fase 6).
