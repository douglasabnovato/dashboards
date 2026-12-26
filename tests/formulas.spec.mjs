import { expect, test } from '@playwright/test';

/* As mesmas contas nas duas versões do analytics e no módulo core (#11).
   Os números de entrada e o resultado são os do SimuladorFunilTest.formulasSemArredondarNoMeio. */
const V1 = '/dashboard/2-analytics_dashboard_v1-14-08-2026.html';
const V2 = '/dashboard/3-analytics_dashboard_v2-14-08-2026.html';
const ENTRADA = { 'sim-budget-daily': '30', 'sim-cpa': '9.5', 'sim-conv': '5', 'sim-ticket': '800' };

/* Sem rede externa: o Chart.js vira um objeto vazio, porque aqui importam as contas e não o gráfico.
   Ele entra direto na página: o integrity do script recusa, de propósito, um arquivo trocado (#17) */
async function abrir(page, endereco) {
  await page.addInitScript(() => {
    window.Chart = class {
      constructor(alvo, config) {
        this.data = config.data;
      }
      update() {}
    };
  });
  await page.route((url) => url.hostname !== '127.0.0.1', (rota) => rota.abort());
  await page.goto(endereco);
}

for (const [versao, endereco] of [['v1', V1], ['v2', V2]]) {
  test(`${versao}: o simulador dá o ROAS do módulo core`, async ({ page }) => {
    await abrir(page, endereco);
    await page.evaluate((entrada) => {
      setMode('sim');
      for (const [id, valor] of Object.entries(entrada)) document.getElementById(id).value = valor;
      updateSim();
    }, ENTRADA);
    await expect(page.locator('#sim-roas')).toHaveText('4,21x');
    await expect(page.locator('#sim-vendas')).toHaveText('4,7 Alunos');
    await expect(page.locator('#sim-fat')).toHaveText(/3\.789$/);
    await expect(page.locator('#kpi-leads')).toHaveText('95');
  });

  test(`${versao}: CPA e CPC do histórico são ponderados, em todas as fases e na fase 3`, async ({ page }) => {
    await abrir(page, endereco);
    await page.evaluate(() => filterPhase('all'));
    await expect(page.locator('#kpi-cpa')).toHaveText('R$ 9,27');
    await expect(page.locator('#kpi-cpc')).toHaveText('R$ 0,94');
    await page.evaluate(() => filterPhase(3));
    await expect(page.locator('#kpi-cpa')).toHaveText('R$ 9,65');
    await expect(page.locator('#kpi-cpc')).toHaveText('R$ 1,19');
  });

  /* Ponto só separa milhar ("R$ 9.336"); 1 ou 2 casas depois de um ponto são decimal no formato errado */
  test(`${versao}: os números usam vírgula decimal antes e depois do clique`, async ({ page }) => {
    await abrir(page, endereco);
    const comPonto = () =>
      page.evaluate(() => {
        const copia = document.body.cloneNode(true);
        copia.querySelectorAll('script, style').forEach((no) => no.remove());
        return copia.textContent.replace(/\bv\d\.\d\b/g, '').match(/\d+\.\d{1,2}(?!\d)[^\s]*/g) ?? [];
      });
    expect(await comPonto(), 'ao abrir').toEqual([]);
    await page.evaluate(() => filterPhase(3));
    expect(await comPonto(), 'depois de escolher a fase 3').toEqual([]);
    await expect(page.locator('#table-body')).toContainText('R$ 1,17');
    await page.evaluate(() => {
      setMode('sim');
      updateSim();
    });
    expect(await comPonto(), 'no simulador').toEqual([]);
    await expect(page.locator('#val-conv')).toHaveText('5,0%');
  });

  /* A nota muda de texto quando o ROAS fica abaixo de 2; 30 por dia, CPA 10, 1,5% e ticket 500 dão 0,75 */
  test(`${versao}: com ROAS baixo, a nota de margem também usa vírgula decimal`, async ({ page }) => {
    await abrir(page, endereco);
    await page.evaluate(() => {
      setMode('sim');
      const baixo = { 'sim-budget-daily': '30', 'sim-cpa': '10', 'sim-conv': '1.5', 'sim-ticket': '500' };
      for (const [id, valor] of Object.entries(baixo)) document.getElementById(id).value = valor;
      updateSim();
    });
    await expect(page.locator('#sim-roas')).toHaveText('0,75x');
    await expect(page.getByText('Atenção à Margem (ROAS 0,75x):')).toBeVisible();
  });

  /* O texto de abertura vem escrito no HTML; sem este teste ele pode voltar a divergir da soma dos meses */
  test(`${versao}: os cartões mostram ao abrir o mesmo valor que depois do clique`, async ({ page }) => {
    await abrir(page, endereco);
    const cartoes = () => page.locator('#kpi-invest, #kpi-leads, #kpi-cpa, #kpi-cpc').allInnerTexts();
    const aoAbrir = await cartoes();
    expect(aoAbrir[0]).toBe('R$ 9.336');
    /* A média escrita no cartão é a soma dividida pelos 10 meses da tabela */
    const meses = await page.evaluate(() => rawData.length);
    await expect(page.locator('#kpi-invest-sub')).toHaveText(`Média R$ ${Math.round(9336 / meses)}/mês`);
    await page.evaluate(() => filterPhase('all'));
    expect(await cartoes()).toEqual(aoAbrir);
  });
}

test('v2: o guia mostra o investimento e o CPA que saem dos meses de cada fase', async ({ page }) => {
  await abrir(page, V2);
  const guia = await page.evaluate(() => document.body.textContent.replace(/\s+/g, ' '));
  for (const fase of [1, 2, 3]) {
    await page.evaluate((f) => filterPhase(f), fase);
    const [investido, conversas, cpa] = await page.locator('#kpi-invest, #kpi-leads, #kpi-cpa').allInnerTexts();
    expect(guia, `fase ${fase}`).toContain(`Investido: ${investido} | ${conversas} conversas`);
    /* Na fase 2 o guia cita o CPA do melhor mês, não o médio */
    if (fase !== 2) expect(guia, `fase ${fase}`).toContain(`CPA Médio: ${cpa}/lead`);
  }
});
/* fim de formulas.spec.mjs */
