import { expect, test } from '@playwright/test';

test('o portal não depende de CDN para pintar', async ({ page }) => {
  const externos = [];
  page.on('request', (q) => {
    if (!q.url().startsWith('http://127.0.0.1')) externos.push(q.url());
  });
  await page.goto('/');
  await expect(page.locator('#view-home')).toBeVisible();
  expect(externos).toEqual([]);
});

test('ícone e cartão de compartilhamento existem no endereço declarado', async ({ page, request }) => {
  await page.goto('/');
  for (const href of await page.locator('link[rel*="icon"]').evaluateAll((els) => els.map((e) => e.href))) {
    expect((await request.get(href)).status(), href).toBe(200);
  }
  const imagem = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(imagem).toMatch(/^https:\/\/douglasabnovato\.github\.io\/dashboards\//);
  expect((await request.get(imagem.replace('https://douglasabnovato.github.io/dashboards', ''))).status()).toBe(200);
});

test('cada dashboard aberto direto também tem ícone', async ({ page, request }) => {
  await page.goto('/');
  const paginas = await page.locator('a[href$=".html"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')))]);
  expect(paginas.length).toBe(3);
  for (const pagina of paginas) {
    const html = await (await request.get('/' + pagina)).text();
    const icone = html.match(/<link rel="icon" href="([^"]+)"/)?.[1];
    expect(icone, pagina).toBeTruthy();
    expect((await request.get(new URL(icone, new URL('/' + pagina, page.url())).href)).status(), pagina).toBe(200);
  }
});

test('abrir um dashboard mostra o visualizador e voltar retorna ao início', async ({ page }) => {
  await page.goto('/');
  await page.locator('button[onclick^="loadInViewer"]').first().click();
  await expect(page.locator('#view-viewer')).toBeVisible();
  await expect(page.locator('#hub-iframe')).toHaveAttribute('src', /dashboard\//);
  await page.locator('#nav-home').click();
  await expect(page.locator('#view-home')).toBeVisible();
});

test('em 375 px não há rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

/* Os dashboards pedem o Chart.js, a fonte Inter e o Font Awesome a sites de fora. Neste teste o que importa é o
   portal: a rede externa responde vazio na hora, e o "carregando" some sem depender dela (#26). */
async function cortarRedeExterna(page) {
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (rota) => {
      const tipo = rota.request().resourceType() === 'stylesheet' ? 'text/css' : 'application/javascript';
      return rota.fulfill({ status: 200, contentType: tipo, body: '' });
    },
  );
}

test('dashboard que não abre mostra o erro e deixa tentar de novo', async ({ page }) => {
  await cortarRedeExterna(page);
  await page.route('**/dashboard/2-analytics_dashboard_v1-14-08-2026.html', (rota) =>
    rota.fulfill({ status: 404, body: 'não encontrado' }),
  );
  await page.goto('/');
  await page.locator('button[onclick*="2-analytics_dashboard_v1"]').click();
  const erro = page.getByRole('alert');
  await expect(erro).toContainText('Não foi possível abrir este dashboard');
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeFocused();
  await expect(page.locator('#hub-iframe')).not.toHaveAttribute('src', /dashboard\//);

  await page.unroute('**/dashboard/2-analytics_dashboard_v1-14-08-2026.html');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.locator('#hub-iframe')).toHaveAttribute('src', /2-analytics_dashboard_v1/);
  await expect(page.locator('#viewer-erro')).toBeHidden();
  await expect(page.locator('#viewer-carregando')).toBeHidden();
});

test('o último dashboard escolhido vence, mesmo com a lista em outra ordem', async ({ page }) => {
  await page.goto('/');
  const botoes = page.locator('button[onclick^="loadInViewer"]');
  await botoes.last().click();
  await page.locator('#nav-home').click();
  await botoes.first().click();
  const esperado = (await botoes.first().getAttribute('onclick')).match(/'([^']+)'/)[1];
  await expect(page.locator('#hub-iframe')).toHaveAttribute('src', esperado);
});

test('os números aparecem como ilustrativos no portal e nos dashboards (decisão D4)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#aviso-ilustrativo')).toHaveText(/ilustrativos/);
  await expect(page.locator('#view-home')).not.toContainText(/auditados|indicadores reais/);
  await page.locator('button[onclick*="2-analytics_dashboard_v1"]').click();
  await expect(page.locator('#view-viewer')).toContainText('Números ilustrativos');
  for (const arquivo of ['dashboard/2-analytics_dashboard_v1-14-08-2026.html', 'dashboard/3-analytics_dashboard_v2-14-08-2026.html']) {
    await page.goto('/' + arquivo, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-aviso="ilustrativo"]')).toHaveText(/ilustrativos/);
  }
});
