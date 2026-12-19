# ADR-004 — Vínculo pagamento→invoice: endereço diversificado por invoice

**Status:** Aceito
**Data:** 2026-12-19
**Fase:** 2

## Contexto

Precisamos atribuir cada pagamento ZEC recebido ao invoice correto. Duas opções:

1. **Endereço por invoice:** derivar um endereço shielded diversificado (`newAddresses` do zkool_graphql) para cada invoice; o vínculo é o endereço.
2. **Endereço fixo + memo:** um endereço por merchant; o comprador inclui um memo com o id do invoice.

Evidências da Fase 0: `newAddresses(idAccount)` gera próximos endereços (inclusive Orchard/Sapling) e o evento `Tx` da subscription traz `notes[].address` e `notes[].memo` por nota recebida.

## Decisão

**Endereço diversificado por invoice** (opção 1), com o memo do comprador usado apenas como metadado opcional.

## Justificativa

- Carteiras Zcash (Zkool, Zashi, Ywallet) nem sempre expõem campo de memo no fluxo de envio; exigir memo quebraria o checkout.
- O endereço é inequívoco: a nota recebida chega com `address` no evento `Tx` — a associação invoice↔pagamento é determinística e auditável.
- `newAddresses` é idempotente por chamada (incrementa `dindex`); guardamos `diversifier_index` no invoice para rastreabilidade.
- Custo: mais endereços derivados — sem limite prático relevante para MVP.

## Consequências

- `invoice.zec_address` + `invoice.diversifier_index` persistidos na criação.
- Regra BN-006 (pagamento válido apenas para o endereço do invoice) cai de graça.
- Plano de contingência (se `newAddresses` falhar em regtest): usar endereço único do merchant + memo obrigatório, registrado como fallback — verificado antes do gate da fatia S2.
