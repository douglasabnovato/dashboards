/* Os 3 dashboards usam o CSS gerado por `npm run css`, sem o Tailwind Play CDN (issue #17) */
import { expect, test } from '@playwright/test';

const DASHBOARDS = [
  'dashboard/2-analytics_dashboard_v1-14-08-2026.html',
  'dashboard/3-analytics_dashboard_v2-14-08-2026.html',
  'kanban/1-weekly_dashboard-31-07-2026.html',
];

for (const url of DASHBOARDS) {
  test(`${url}: não pede nada ao cdn.tailwindcss.com e tem estilo sem a rede externa`, async ({ page }) => {
    const pedidos = [];
    page.on('request', (pedido) => pedidos.push(new URL(pedido.url()).hostname));
    await page.route((endereco) => endereco.hostname !== '127.0.0.1', (rota) => rota.abort());
    await page.goto(url);
    expect(pedidos).not.toContain('cdn.tailwindcss.com');
    /* .flex vem só do CSS gerado: sem ele, o elemento volta a display block */
    await expect(page.locator('div.flex:visible').first()).toHaveCSS('display', 'flex');
  });

  test(`${url}: todo script de fora tem versão fixa e integrity`, async ({ page }) => {
    await page.goto(url);
    const soltos = await page.locator('script[src^="http"]').evaluateAll((scripts) =>
      scripts.filter((s) => !s.integrity || !/@\d+\.\d+\.\d+\//.test(s.src)).map((s) => s.src),
    );
    expect(soltos).toEqual([]);
  });
}
