/* Acessibilidade: axe no portal (desktop e celular) e nos 3 dashboards, e uso só com teclado (issues #12, #13 e #16) */
/* O portal não tem tema escuro próprio (nenhum prefers-color-scheme no CSS): testar "escuro" repetiria a tela clara */
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const DASHBOARDS = [
  { url: 'dashboard/2-analytics_dashboard_v1-14-08-2026.html', controles: ['btn-mode-real', 'btn-mode-sim'] },
  { url: 'dashboard/3-analytics_dashboard_v2-14-08-2026.html', controles: ['tab-btn-guide', 'btn-mode-sim', 'sim-budget-daily', 'sim-ticket'] },
  { url: 'kanban/1-weekly_dashboard-31-07-2026.html', controles: ['Coluna Backlog Geral', 'Coluna Concluído'] },
];

/* O CSS dos dashboards é local (#17). O Chart.js, a fonte Inter e o Font Awesome ainda vêm de fora: estes testes precisam de rede */

/* Percorre a página com Tab e devolve, para cada parada, id ou nome, se tem nome acessível e se o foco aparece */
async function percorrerComTab(page, limite = 80) {
  const paradas = [];
  for (let i = 0; i < limite; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      /* Foco visível: o contorno ou a sombra mudam entre o elemento focado e o mesmo elemento sem foco */
      const marca = (cs) => `${cs.outlineStyle}|${cs.outlineWidth}|${cs.outlineColor}|${cs.boxShadow}|${cs.borderColor}`;
      const comFoco = marca(getComputedStyle(el));
      const cs = getComputedStyle(el);
      const temIndicador = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
      el.blur();
      const semFoco = marca(getComputedStyle(el));
      el.focus();
      /* Nome acessível: aria-label, aria-labelledby, label ou title; texto interno só fora de campos de formulário */
      const porId = el.getAttribute('aria-labelledby')?.split(' ').map((id) => document.getElementById(id)?.innerText ?? '').join(' ');
      const campo = ['SELECT', 'INPUT', 'TEXTAREA'].includes(el.tagName);
      const nome = (el.getAttribute('aria-label') || porId || (el.labels?.[0]?.innerText ?? '') || el.getAttribute('title') || (campo ? '' : el.innerText) || '').trim();
      return { chave: el.id || el.getAttribute('aria-label') || el.outerHTML.slice(0, 80), nome, foco: temIndicador && comFoco !== semFoco };
    });
    if (!info || paradas.some((p) => p.chave === info.chave && p.nome === info.nome)) break;
    paradas.push(info);
  }
  return paradas;
}

const LARGURAS = [
  { nome: 'desktop', width: 1280, height: 800 },
  { nome: 'celular', width: 375, height: 812 },
];

test('o CSS do portal não tem tema escuro próprio, então o axe roda em larguras, não em esquemas de cor', async ({ request }) => {
  const css = await (await request.get('/assets/portal.css')).text();
  const html = await (await request.get('/')).text();
  expect(css + html).not.toContain('prefers-color-scheme');
});

for (const { nome, width, height } of LARGURAS) {
  test(`portal sem violações do axe em ${nome} (${width} px), no início, no visualizador e no erro`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.locator('button[onclick^="loadInViewer"]').first().click();
    await expect(page.locator('#view-viewer')).toBeVisible();
    expect((await new AxeBuilder({ page }).exclude('#hub-iframe').analyze()).violations).toEqual([]);

    await page.route('**/kanban/1-weekly_dashboard-31-07-2026.html', (rota) => rota.fulfill({ status: 404, body: 'não encontrado' }));
    await page.locator('#quick-selector').selectOption('kanban/1-weekly_dashboard-31-07-2026.html');
    await expect(page.getByRole('alert')).toBeVisible();
    expect((await new AxeBuilder({ page }).exclude('#hub-iframe').analyze()).violations).toEqual([]);
  });
}

for (const { url, controles } of DASHBOARDS) {
  test(`${url}: sem violação do axe, nem moderada, e controles alcançados por Tab com foco visível`, async ({ page }) => {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    /* #16: barra todas as violações, inclusive as moderadas (heading-order, landmark-one-main e region) */
    const violacoes = (await new AxeBuilder({ page }).analyze()).violations;
    expect(violacoes.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);

    /* No Analytics v2 o simulador começa oculto: roda o axe de novo com ele aberto */
    if (url.includes('3-analytics')) {
      await page.locator('#btn-mode-sim').click();
      const violacoesSim = (await new AxeBuilder({ page }).analyze()).violations;
      expect(violacoesSim.map((v) => v.id)).toEqual([]);
    }
    /* No Kanban, troca o filtro para conferir o contraste dos filtros inativos e o aria-pressed */
    if (url.includes('kanban')) {
      await page.getByRole('button', { name: /A - MedTrem/ }).click();
      await expect(page.getByRole('button', { name: /A - MedTrem/ })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('button', { name: 'All Projects' })).toHaveAttribute('aria-pressed', 'false');
      /* A cor do filtro muda em 0,15 s: o axe só mede depois que as transições terminam, senão lê uma cor do meio do caminho */
      await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {}))));
      const violacoesFiltro = (await new AxeBuilder({ page }).analyze()).violations;
      expect(violacoesFiltro.map((v) => v.id)).toEqual([]);
      await page.getByRole('button', { name: 'All Projects' }).click();
    }
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    const paradas = await percorrerComTab(page);
    const chaves = paradas.map((p) => p.chave);
    for (const controle of controles) expect(chaves).toContain(controle);
    expect(paradas.filter((p) => !p.foco).map((p) => p.chave)).toEqual([]);
    expect(paradas.filter((p) => !p.nome).map((p) => p.chave)).toEqual([]);
  });
}

/* No celular, a tabela que não cabe rola por dentro, e tem de rolar também pelo teclado (WCAG 2.1.1) */
for (const { url } of DASHBOARDS) {
  test(`${url}: no celular (375 px), sem violação do axe, e cada tabela que rola tem nome, foco visível e rola com a seta`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    const abas = url.includes('3-analytics') ? ['#tab-btn-dash', '#tab-btn-guide'] : [null];
    for (const aba of abas) {
      if (aba) await page.locator(aba).click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);

      for (const tabela of await page.locator('.overflow-x-auto:has(table):visible').all()) {
        expect(await tabela.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
        await page.keyboard.press('Shift');
        await tabela.focus();
        await expect(tabela).toBeFocused();
        await expect(tabela).toHaveRole('region');
        await expect(tabela).toHaveAccessibleName(/Tabela|Matriz/);
        await expect(tabela).toHaveCSS('outline-style', 'solid');
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => tabela.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      }
    }
  });
}

for (const width of [320, 375]) {
  test(`analytics v2 em ${width} px: a página não rola para o lado e cada balão de ajuda abre dentro da tela`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto(DASHBOARDS[1].url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const ajudas = page.locator('.has-tooltip:visible');
    await expect(ajudas).toHaveCount(9);
    for (const ajuda of await ajudas.all()) {
      await ajuda.hover();
      const balao = ajuda.locator('.tooltip-text');
      await expect(balao).toBeVisible();
      const { x, width: largura } = await balao.boundingBox();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + largura).toBeLessThanOrEqual(width);
    }
  });
}

test('no visualizador, Tab entra no dashboard e Shift+Tab volta à barra do portal', async ({ page }) => {
  await page.goto('/');
  await page.locator('button[onclick*="2-analytics_dashboard_v1"]').click();
  await expect(page.locator('#view-viewer')).toBeVisible();
  await page.frameLocator('#hub-iframe').locator('#btn-mode-real').waitFor();

  await page.locator('button[onclick="reloadIframe()"]').first().focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#hub-iframe')).toBeFocused();
  const dentro = await page.frameLocator('#hub-iframe').locator(':focus').count();
  if (dentro === 0) await page.keyboard.press('Tab');
  await expect(page.frameLocator('#hub-iframe').locator(':focus')).toHaveCount(1);

  await page.keyboard.press('Shift+Tab');
  if (await page.frameLocator('#hub-iframe').locator(':focus').count()) await page.keyboard.press('Shift+Tab');
  await expect(page.locator('button[onclick="reloadIframe()"]').first()).toBeFocused();
});
/* fim de acessibilidade.spec.mjs */
