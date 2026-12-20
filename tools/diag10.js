const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 420, height: 860 } })).newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2400);
  const info = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[data-testid]')].map(e => e.getAttribute('data-testid'));
    const mode = document.querySelector('[data-testid="auth-mode-root"]');
    const input = document.querySelector('[data-testid="auth-username"]');
    return {
      ids: ids.filter(i => i.startsWith('auth-')),
      modeTop: mode ? Math.round(mode.getBoundingClientRect().top) : null,
      inputTop: input ? Math.round(input.getBoundingClientRect().top) : null,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();

