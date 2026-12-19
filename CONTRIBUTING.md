# Contribuindo — Elazull

## Idioma

- Documentação (README, ADRs, issues): português do Brasil.
- Código, variáveis, commits e logs: inglês.

## Fluxo

1. Abra uma issue descrevendo a mudança.
2. Crie uma branch a partir de `main`: `feat/curto-descritivo` ou `fix/curto-descritivo`.
3. Commits pequenos e atômicos com [Conventional Commits](https://www.conventionalcommits.org/) (enforçado por commitlint):
   - `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `ci:`
4. Antes do PR: `pnpm lint && pnpm typecheck && pnpm test` passando localmente.
5. PR com descrição do porquê; ao menos uma revisão (papel REV) antes do merge.

## Regras do projeto

- TypeScript estrito: proibido `any` e `as` sem justificativa escrita.
- Toda entrada externa validada com Zod.
- Nenhum segredo commitado; use `.env` (gitignored) a partir de `.env.example`.
- Testnet/regtest apenas.
- Nenhum TODO sem issue associada.
