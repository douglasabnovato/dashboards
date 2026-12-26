/* Os números não foram confirmados: nenhuma tela pode chamá-los de auditados nem de histórico real */
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';

const AFIRMA = /auditad|hist[oó]rico real|padr[aã]o real|fonte: windsor|fonte do relat[oó]rio|\(conta: byte|conta byte class/i;

for (const pagina of ['2-analytics_dashboard_v1-14-08-2026.html', '3-analytics_dashboard_v2-14-08-2026.html']) {
  test(`${pagina}: no histórico e no simulador, nenhum texto diz que os números são reais`, async ({ page }) => {
    await page.goto('/dashboard/' + pagina);
    await expect(page.locator('[data-aviso="ilustrativo"]')).toContainText('não foram confirmados');
    const texto = () => page.evaluate(() => {
      const copia = document.body.cloneNode(true);
      copia.querySelectorAll('script, style').forEach((el) => el.remove());
      return copia.textContent.replace(/\s+/g, ' ');
    });
    expect((await texto()).match(AFIRMA)?.[0]).toBeUndefined();
    /* A nota do especialista com verba baixa é a que cita o histórico */
    await page.locator('#btn-mode-sim').click();
    await page.locator('input[type="range"]').first().evaluate((el) => {
      el.value = el.min;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(await texto()).toContain('Alerta de Orçamento Reduzido');
    expect((await texto()).match(AFIRMA)?.[0]).toBeUndefined();
  });
}

test('versão Java: páginas e textos do simulador também não afirmam que os números são reais', () => {
  const paginas = 'web/src/main/resources/META-INF/resources/';
  const moldura = paginas + 'WEB-INF/layout.xhtml';
  const simulador = 'core/src/main/java/com/learntech/dashboards/core/simulador/';
  const arquivos = [
    moldura,
    ...readdirSync(paginas).filter((f) => f.endsWith('.xhtml')).map((f) => paginas + f),
    ...readdirSync(simulador).map((f) => simulador + f),
  ];
  expect(arquivos.filter((f) => AFIRMA.test(readFileSync(f, 'utf8')))).toEqual([]);
});
test('docs/MVP.md cita os botões do Analytics pelo nome que está na tela', () => {
  const nomes = readFileSync('docs/MVP.md', 'utf8').match(/botões "[^"]+"/g);
  expect(nomes).toEqual(['botões "Histórico de Exemplo"', 'botões "Histórico de Exemplo"']);
});
/* fim de numeros-ilustrativos.spec.mjs */
