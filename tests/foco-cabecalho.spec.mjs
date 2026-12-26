/* Voltando com Shift+Tab, o que recebe o foco não fica atrás do cabeçalho, que no celular tem até 154 px */
import { expect, test } from '@playwright/test';

for (const pagina of ['', 'kanban/1-weekly_dashboard-31-07-2026.html']) {
  for (const width of [1280, 375]) {
    test(`${pagina || 'portal'} em ${width} px: Shift+Tab não deixa o foco atrás do cabeçalho`, async ({ page }) => {
      await page.setViewportSize({ width, height: 600 });
      await page.goto('/' + pagina);
      await page.locator('main :is(a, button, select):visible').last().focus();
      const escondidos = [];
      let vistos = 0;
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Shift+Tab');
        const foco = await page.evaluate(() => {
          const el = document.activeElement;
          const cabecalho = document.querySelector('header');
          if (el === document.body || cabecalho.contains(el)) return null;
          return { nome: el.textContent.trim().slice(0, 30), falta: cabecalho.offsetHeight - el.getBoundingClientRect().top };
        });
        if (!foco) break;
        vistos += 1;
        if (foco.falta > 0) escondidos.push(`${foco.nome} (${Math.round(foco.falta)} px)`);
      }
      expect(vistos).toBeGreaterThan(3);
      expect(escondidos).toEqual([]);
    });
  }
}
/* fim de foco-cabecalho.spec.mjs */
