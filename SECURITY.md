# Política de Segurança — Elazull

## Divulgação de vulnerabilidades

Encontrou uma vulnerabilidade? **Não abra issue pública.**

1. Escreva para `security@elazull.example` (PGP disponível mediante solicitação).
2. Inclua: descrição, passos de reprodução, impacto estimado, ambiente.
3. Resposta em até 72h; correção coordenada em até 30 dias para severidade alta.

## Escopo

Em escopo: `apps/api`, `apps/web`, `packages/*`, `contracts/`, infra de deploy.
Fora de escopo: vulnerabilidades de dependências upstream reporte ao projeto original.

## Regras de manuseio de segredos

- Seeds/chaves privadas nunca em código, logs ou banco em texto plano.
- Rotação de segredos documentada em `docs/fase6/` (plano de incidentes).

## Testnet apenas

Este projeto opera em ZEC regtest/testnet e BSC testnet. Nenhuma funcionalidade com valor real está habilitada por padrão.
