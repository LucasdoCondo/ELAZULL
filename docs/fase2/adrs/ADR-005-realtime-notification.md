# ADR-005 — Notificação em tempo real: SSE para a interface + webhook assinado para o backend do comerciante

**Status:** Aceito
**Data:** 2026-12-19
**Fase:** 2

## Contexto

RF-010 exige atualização da interface em ≤ 5s; RF-011 exige webhook assinado para o sistema do comerciante. Candidatos para a interface: SSE (Server-Sent Events) ou WebSocket.

## Decisão

1. **Interface:** **SSE** (GET `/events/stream`, `text/event-stream`).
2. **Comerciante (sistema externo):** **webhook** HTTP POST assinado com HMAC-SHA256 + timestamp + retry/backoff.

## Justificativa

- O fluxo de notificação é unidirecional (servidor → cliente). SSE é mais simples que WebSocket: reconexão automática nativa (`EventSource`), sem upgrade de protocolo, atravessa proxies.
- WebSocket seria necessário apenas se o cliente enviasse mensagens — não é o caso.
- O checkout público (comprador) usa o mesmo canal SSE por `invoiceId` sem autenticação (só leitura de status), enquanto o dashboard usa SSE autenticado por JWT.
- Webhooks mantêm a semântica exigida: `X-Elazull-Signature`, `X-Elazull-Timestamp`, janela anti-replay de 5 min, comparação em tempo constante, 5 tentativas com backoff (1s,2s,4s,8s,16s).

## Consequências

- Eventos são publicados internamente em um barramento em memória + persistidos em `webhook_deliveries` para entrega garantida com retry.
- Reconexão SSE suporta `Last-Event-ID` para reenvio de eventos perdidos (o `id` do evento = id sequencial do event store).
