# Máquina de Estados do Invoice — Elazull

**Versão:** 1.0  
**Fase:** Fase 1 — Especificação e Requisitos  
**Idioma:** Português do Brasil

---

## Estados

| Estado             | Descrição                                                         | Terminal? |
| ------------------ | ----------------------------------------------------------------- | --------- |
| CREATED            | Invoice criado pelo merchant, aguardando geração de endereço ZEC. | Não       |
| AWAITING_PAYMENT   | Endereço ZEC gerado, invoice ativo aguardando pagamento.          | Não       |
| PAYMENT_DETECTED   | Transação detectada na mempool para o endereço do invoice.        | Não       |
| CONFIRMING         | Contando confirmações on-chain (padrão: 10).                      | Não       |
| PAID               | Confirmações atingidas, pagamento válido.                         | Não       |
| SETTLEMENT_PENDING | Liquidação ZEC → stablecoin/BNB em andamento via adapter.         | Não       |
| SETTLED            | Liquidação concluída, recibo on-chain emitido.                    | Sim       |
| UNDERPAID          | Valor recebido inferior ao esperado (fora tolerância ±1%).        | Não       |
| OVERPAID           | Valor recebido superior ao esperado (fora tolerância ±1%).        | Não       |
| EXPIRED            | Prazo atingido sem pagamento válido.                              | Sim       |
| FAILED             | Erro crítico no processamento ou liquidação.                      | Sim       |

## Diagrama de Transições

```mermaid
stateDiagram-v2
    [*] --> CREATED: merchant cria invoice

    CREATED --> AWAITING_PAYMENT: endereço ZEC gerado

    AWAITING_PAYMENT --> PAYMENT_DETECTED: tx na mempool, valor >= esperado
    AWAITING_PAYMENT --> EXPIRED: expiresAt atingido

    PAYMENT_DETECTED --> CONFIRMING: 1ª confirmação on-chain
    PAYMENT_DETECTED --> UNDERPAID: valor < esperado (fora tolerância)
    PAYMENT_DETECTED --> OVERPAID: valor > esperado (fora tolerância)

    CONFIRMING --> PAID: N confirmações atingidas
    CONFIRMING --> UNDERPAID: valor insuficiente após confirmações

    UNDERPAID --> PAID: complemento recebido
    UNDERPAID --> EXPIRED: expiresAt atingido

    OVERPAID --> PAID: merchant aceita excedente
    OVERPAID --> EXPIRED: expiresAt atingido

    PAID --> SETTLEMENT_PENDING: liquidação ZEC → stablecoin iniciada
    PAID --> FAILED: erro crítico

    SETTLEMENT_PENDING --> SETTLED: liquidação concluída
    SETTLEMENT_PENDING --> FAILED: falha na liquidação

    EXPIRED --> [*]
    FAILED --> [*]
    SETTLED --> [*]
    PAID --> [*]: sem liquidação
```

## Tabela de Transições

| Estado Atual            | Evento Disparador                     | Estado Destino     | Ação Resultante                                  |
| ----------------------- | ------------------------------------- | ------------------ | ------------------------------------------------ |
| CREATED                 | endereço ZEC gerado via zkool_graphql | AWAITING_PAYMENT   | Persistir endereço; notificar interface          |
| AWAITING_PAYMENT        | tx detectado na mempool               | PAYMENT_DETECTED   | Persistir payment; notificar interface + webhook |
| AWAITING_PAYMENT        | expiresAt < now()                     | EXPIRED            | Marcar expirado; notificar                       |
| PAYMENT_DETECTED        | 1ª confirmação on-chain               | CONFIRMING         | Iniciar contagem de confirmações                 |
| PAYMENT_DETECTED        | valor < esperado (fora ±1%)           | UNDERPAID          | Notificar divergência de valor                   |
| PAYMENT_DETECTED        | valor > esperado (fora ±1%)           | OVERPAID           | Notificar divergência de valor                   |
| CONFIRMING              | N confirmações atingidas              | PAID               | Disparar liquidação; notificar                   |
| CONFIRMING              | valor insuficiente após confirmações  | UNDERPAID          | Notificar divergência                            |
| UNDERPAID               | complemento de pagamento recebido     | PAID               | Atualizar valor total; notificar                 |
| UNDERPAID               | expiresAt < now()                     | EXPIRED            | Marcar expirado                                  |
| OVERPAID                | merchant aceita valor excedente       | PAID               | Processar pagamento completo; notificar          |
| OVERPAID                | expiresAt < now()                     | EXPIRED            | Marcar expirado                                  |
| PAID                    | iniciar liquidação via adapter        | SETTLEMENT_PENDING | Chamar NEAR Intents/1Click                       |
| PAID                    | erro crítico no processamento         | FAILED             | Notificar falha; merchant pode retry             |
| SETTLEMENT_PENDING      | liquidação concluída com sucesso      | SETTLED            | Emitir recibo on-chain (BSC testnet); notificar  |
| SETTLEMENT_PENDING      | falha na liquidação após retentativas | FAILED             | Notificar falha de liquidação                    |
| Qualquer (não terminal) | cancelamento manual pelo merchant     | EXPIRED            | Apenas se status != PAID/SETTLED                 |

## Regras de Integridade

- **Não há estados órfãos:** todo estado não-terminal tem pelo menos uma transição de saída definida.
- **Não há transições ambíguas:** cada par (estado, evento) mapeia para no máximo um estado destino.
- **Estados terminais:** EXPIRED, FAILED, SETTLED não têm transições de saída.
- **PAID pode ser terminal** se o merchant não configurar liquidação automática.
