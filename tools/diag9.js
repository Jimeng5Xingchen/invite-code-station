const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0,300)));
  page.on('console', (m) => { const t=m.text(); if (t.includes('console.error')) console.log('LOG', t.slice(0,400)); });
  await page.addInitScript(() => {
    window.addEventListener('message', (e) => { if (e.data && e.data.type==='flash-app-error') console.error('[err]', JSON.stringify(e.data.payload).slice(0,400)); });
  });
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1500);
  await page.getByTestId('admin-tab-overview').click(); await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="admin-overview-panel"]');
    const ov = document.querySelector('[data-testid^="ov-"]');
    const t = document.querySelector('[data-testid^="trend-"]');
    return {
      panel: !!panel, ov: !!ov, trend: !!t,
      txt: (panel ? panel.innerText : document.querySelector('[data-testid="admin-tab-overview"]') ? 'tab-only' : 'none').slice(0,120),
    };
  });
  console.log(JSON.stringify(info));
  await browser.close();
})();

