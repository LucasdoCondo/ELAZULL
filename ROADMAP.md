# Roadmap — Elazull

Milestones alinhados às fases do projeto.

## Fase 3 — Fundação do repositório

- [x] Monorepo pnpm + TypeScript estrito
- [x] Lint (ESLint + security), Prettier, commitlint, Husky
- [ ] CI verde (lint, typecheck, testes, cobertura, auditoria)

## Fase 4 — Fatias verticais

- [x] S1 merchant e invoice — especificado
- [ ] S1 implementado com gate
- [ ] S2 integração zkool_graphql (health, conta, endereço)
- [ ] S3 detecção de pagamento via subscription
- [ ] S4 notificações (SSE + webhooks HMAC)
- [ ] S5 liquidação via SettlementAdapter
- [ ] S6 contrato de recibo na BSC testnet
- [ ] S7 checkout do comprador
- [ ] S8 dashboard do comerciante
- [ ] S9 (stretch, requer aprovação do PO) prova de pagamento verificável

## Fase 5 — Testes integrados

- [ ] Cobertura ≥ 80% nos pacotes críticos
- [ ] E2E Playwright dos fluxos comerciante/comprador

## Fase 6 — Segurança e revisão final

- [ ] SAST + dependências sem achados críticos/altos
- [ ] Slither no contrato
- [ ] Plano de incidentes

## Fase 7 — Entrega

- [ ] Deploy público em testnet
- [ ] Vídeo de 2 minutos + post no X
- [ ] Checklist de submissão HackQuest

## Pós-hackathon (fora do MVP)

- Prova de pagamento verificável por terceiros
- Múltiplas moedas de recebimento
- FROST/multisig para merchants
- Mainnet
