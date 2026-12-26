# Histórico do README

Trechos que saíram do README em 25/12/2026, sem mudança no texto. O estado atual está no README e no MVP.md.

> **Projeto de estudo (N1).** Estado atual em [docs/MVP.md](MVP.md); avaliação antiga (30/10/2026) em [docs/AVALIACAO.md](AVALIACAO.md).

> **Estado em 16/11/2026 (conferido em 12/12/2026):** O GitHub Pages publica só o portal estático (`index.html`), no modo legado (branch `main`, pasta `/`). A versão Java não está publicada: os endereços do Render abaixo são os esperados, se a publicação for feita. Portal: `npm ci`, `npm run css`, `npx playwright install chromium` e `npm test`, com Node 22.12 ou mais novo (porta 4173; outra porta com `PORTA_PORTAL=4791 npm test` no Bash ou `$env:PORTA_PORTAL=4791; npm test` no PowerShell). Critérios em [docs/MVP.md](MVP.md).

## Estado e próximos passos (conferido em 12/12/2026)

**Estado:** Estudo (N1), 10 de 10 critérios aplicáveis atendidos; **Finalizado: sim**. Alertas do Dependabot abertos: 0 (`gh api`, 12/12/2026). A `main` exige PR e os jobs `build` e `portal` do CI verdes (ruleset `principal-protegida`). Detalhes em [`docs/MVP.md`](MVP.md).

**No ar:** o portal em https://douglasabnovato.github.io/dashboards/ respondeu 200 em 12/12/2026 (`curl -s -o /dev/null -w "%{http_code}"`). Capturas na seção [Telas](../README.md#telas). A versão Java não está publicada; é estudo local até a decisão da #10.

**Último ciclo na `main`:** a sprint de 19/11/2026 entrou pelo PR #33 (`1bf03a4`, CI run 44525930132 verde). Foi com ela:
- Analytics v1 com região `main` e títulos em ordem nos 3 dashboards; o axe passou a barrar também as violações moderadas (#16).
- O teste do portal roda em 1280 px e 375 px (antes repetia a mesma tela "em claro e escuro").
- `@axe-core/playwright` 4.14.0 e `@playwright/test` 1.65.1; porta do portal por `PORTA_PORTAL`.
- Teste do erro com "Tentar de novo" estável (#26) e `.github/dependabot.yml` com atualizações semanais (#24); as duas fechadas em 19/11/2026.

**Ciclos anteriores:** números ilustrativos e ruleset da `main` (PR #22, 10/11/2026); axe e teclado no CI (PR #18, 07/11/2026); carregando e erro no visualizador (03/11/2026). Todos já estão na `main`.

**PRs do Dependabot:** os abertos (#34 actions de versão maior, #35 Spring Boot 3.5.16 e #41 grupo do portal) ficam com o responsável.

**Próximos passos** (issues `proximo-passo` abertas)
- #37 Este README com as capturas e o estado de 12/12/2026.
- #11 Padronizar as fórmulas de ROAS, CPA e CAC.
- #17 Tirar o Tailwind Play CDN dos dashboards antigos.
- Do responsável: #10 Decidir a publicação da versão Java no Render.
- O Tailwind 4 no portal (#25) ficou fora: versão maior sem ganho para um critério do N1.

**Onde está a documentação**
- Estado dos critérios: [`docs/MVP.md`](MVP.md)
- Plano do ciclo, com as fontes da pesquisa: [`docs/PLANO-DE-ACAO.md`](PLANO-DE-ACAO.md)
- Hospedagem (Pages e Render): [`docs/DEPLOY.md`](DEPLOY.md)
- Arquitetura: [`docs/ARQUITETURA.md`](ARQUITETURA.md)

