/* Texto que dá para ler, botão que o dedo acerta e balão de ajuda que abre sem mouse */
import { expect, test } from '@playwright/test';

const V2 = 'dashboard/3-analytics_dashboard_v2-14-08-2026.html';
const PAGINAS = ['', 'dashboard/2-analytics_dashboard_v1-14-08-2026.html', V2, 'kanban/1-weekly_dashboard-31-07-2026.html'];

for (const pagina of PAGINAS) {
  for (const width of [1280, 375]) {
    test(`${pagina || 'portal'} em ${width} px: nenhum texto abaixo de 12 px${width === 375 ? ', e botões com 44 px de altura' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 });
      await page.goto('/' + pagina);
      const pequenos = await page.evaluate(() => [...document.querySelectorAll('body *')]
        .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && !['SCRIPT', 'STYLE'].includes(el.tagName))
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12)
        .map((el) => el.textContent.trim().slice(0, 40)));
      expect(pequenos).toEqual([]);
      if (width !== 375) return;
      /* O botão de ajuda tem 24 px à vista, e a área de toque em volta dele chega a 44 (teste abaixo) */
      const baixos = await page.locator('button:visible:not(.ajuda), select:visible, input:visible').evaluateAll((els) => els
        .filter((el) => el.getBoundingClientRect().height < 44)
        .map((el) => el.outerHTML.slice(0, 80)));
      expect(baixos).toEqual([]);
    });
  }
}

test('analytics v2: os 9 balões abrem com Tab, fecham com Esc e descrevem o botão', async ({ page }) => {
  await page.goto('/' + V2);
  const ajudas = page.locator('.ajuda:visible');
  await expect(ajudas).toHaveCount(9);
  const vistos = [];
  for (let i = 0; i < 60 && vistos.length < 9; i++) {
    await page.keyboard.press('Tab');
    const foco = page.locator('.ajuda:focus');
    if (!(await foco.count())) continue;
    const balao = page.locator('#' + (await foco.getAttribute('aria-describedby')));
    await expect(balao).toBeVisible();
    await expect(page.locator('.tooltip-text:visible')).toHaveCount(1);
    await expect(foco).toHaveAccessibleName(/^Ajuda: \S/);
    await expect(foco).toHaveAccessibleDescription(/\S{3}/);
    await page.keyboard.press('Escape');
    await expect(balao).toBeHidden();
    await expect(foco).toBeFocused();
    vistos.push(await foco.getAttribute('aria-describedby'));
  }
  expect(new Set(vistos).size).toBe(9);
});

test('analytics v2: depois do Esc, o balão volta a abrir, e o mouse chega até o texto dele', async ({ page }) => {
  await page.goto('/' + V2);
  const ajuda = page.getByRole('button', { name: 'Ajuda: Orçamento Diário' });
  const balao = page.locator('#' + (await ajuda.getAttribute('aria-describedby')));
  await ajuda.hover();
  await expect(balao).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(balao).toBeHidden();
  await page.mouse.move(2, 2);
  await ajuda.hover();
  await expect(balao).toBeVisible();
  const caixa = await balao.boundingBox();
  await page.mouse.move(caixa.x + 20, caixa.y + caixa.height / 2, { steps: 12 });
  await page.waitForTimeout(400);
  await expect(balao).toBeVisible();
});

test('analytics v2 no celular: o toque a 20 px do centro do botão de ajuda ainda acerta o botão', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/' + V2);
  for (const ajuda of await page.locator('.ajuda:visible').all()) {
    await ajuda.scrollIntoViewIfNeeded();
    const acerta = await ajuda.evaluate((el) => {
      const c = el.getBoundingClientRect();
      const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
      return [[0, -20], [0, 20], [-20, 0], [20, 0]].map(([dx, dy]) => document.elementFromPoint(x + dx, y + dy) === el);
    });
    expect(acerta).toEqual([true, true, true, true]);
  }
});
/* fim de leitura-e-toque.spec.mjs */
