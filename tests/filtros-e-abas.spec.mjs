/* Filtro sem resultado no Kanban, e abas e filtros inteiros na tela estreita */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const KANBAN = '/kanban/1-weekly_dashboard-31-07-2026.html';
const V2 = '/dashboard/3-analytics_dashboard_v2-14-08-2026.html';

test('kanban: filtro sem resultado explica e oferece limpar, também pelo teclado', async ({ page }) => {
  await page.goto(KANBAN);
  const aviso = page.locator('#sem-resultado');
  const cartoes = page.locator('.task-card');
  const total = await cartoes.count();
  expect(total).toBeGreaterThan(0);
  await expect(aviso).toBeHidden();

  /* Uma combinação de projeto e dia que não tem tarefa */
  const [projeto, dia] = await page.evaluate(() => {
    for (const p of ['medtrem', 'byteclass', 'volta', 'ecossistema']) {
      for (const d of ['seg', 'ter', 'qua', 'qui', 'sex', 'sem-dia']) {
        const tem = initialTasks.some((t) => t.project === p && (d === 'sem-dia' ? !t.day : t.day === d));
        if (!tem) return [p, d];
      }
    }
    return [];
  });
  expect(dia, 'existe uma combinação vazia').toBeTruthy();
  await page.locator(`.filter-btn[data-target="${projeto}"]`).click();
  await page.locator(`.day-filter-btn[data-target="${dia}"]`).click();
  await expect(cartoes).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Nenhuma tarefa com esses filtros.');

  const limpar = page.getByRole('button', { name: 'Limpar filtros' });
  await expect(limpar).toBeVisible();
  await limpar.focus();
  await page.keyboard.press('Enter');
  await expect(cartoes).toHaveCount(total);
  await expect(aviso).toBeHidden();
  await expect(page.locator('.filter-btn[data-target="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.day-filter-btn[data-target="all"]')).toHaveAttribute('aria-pressed', 'true');
  /* O botão some: o foco não pode se perder */
  await expect(page.locator('.filter-btn[data-target="all"]')).toBeFocused();
});

for (const width of [320, 375]) {
  test(`analytics v2 a ${width} px: abas e modos em até 2 linhas, e cenários inteiros na tela`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(V2);
    const linhas = await page.locator('#tab-btn-dash, #tab-btn-guide, #btn-mode-real, #btn-mode-sim').evaluateAll((els) => els.map((el) => {
      const faixa = document.createRange();
      faixa.selectNodeContents(el);
      const topos = [...faixa.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top + r.height / 2));
      /* Emoji e texto na mesma linha têm centros parecidos: só conta linha nova com mais de 8 px de diferença */
      return topos.sort((a, b) => a - b).filter((t, i, l) => i === 0 || t - l[i - 1] > 8).length;
    }));
    expect(linhas).toHaveLength(4);
    for (const n of linhas) expect(n).toBeLessThanOrEqual(2);
    expect(await cortados(page, '[onclick^="applyPreset"], .phase-btn')).toEqual([]);
  });

  test(`kanban a ${width} px: nenhum filtro cortado, e o quadro continua com altura para usar`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(KANBAN);
    expect(await cortados(page, '.filter-btn, .day-filter-btn')).toEqual([]);
    expect((await page.locator('#kanban-board').boundingBox()).height).toBeGreaterThanOrEqual(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

/* Os que passam da borda da tela ou da caixa em que estão */
function cortados(page, seletor) {
  return page.locator(seletor).evaluateAll((els) => {
    if (!els.length) return ['nenhum item achado'];
    return els.filter((el) => {
      const r = el.getBoundingClientRect();
      const caixa = el.parentElement.getBoundingClientRect();
      return r.left < 0 || r.right > innerWidth + 0.5 || r.right > caixa.right + 0.5;
    }).map((el) => el.textContent.trim().replace(/\s+/g, ' '));
  });
}
/* fim de filtros-e-abas.spec.mjs */

/* O destaque segue a escolha: um filtro em cada linha com cor própria, e os outros sem destaque */
test('kanban: só o filtro escolhido fica destacado, em cada linha', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(KANBAN);
  await page.addStyleTag({ content: '*{transition:none!important}' });
  const destacados = (linha) => page.locator(linha).evaluateAll((els) => {
    const brilho = (cor) => {
      const [r, g, b, a = 1] = cor.match(/[\d.]+/g).map(Number);
      return ((r * 299 + g * 587 + b * 114) / 1000) * a;
    };
    return els.filter((el) => brilho(getComputedStyle(el).backgroundColor) > 150).map((el) => el.dataset.target);
  });
  const conferir = async (projeto, dia) => {
    await page.mouse.move(0, 0);
    expect(await destacados('.filter-btn')).toEqual([projeto]);
    expect(await destacados('.day-filter-btn')).toEqual([dia]);
  };
  await conferir('all', 'all');
  for (const projeto of ['medtrem', 'byteclass', 'volta', 'ecossistema']) {
    await page.locator(`.filter-btn[data-target="${projeto}"]`).click();
    await conferir(projeto, 'all');
  }
  await page.locator('.day-filter-btn[data-target="qua"]').click();
  await conferir('ecossistema', 'qua');
  const { violations } = await new AxeBuilder({ page }).include('#filter-container').include('#day-filter-container').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});
