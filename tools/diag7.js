const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on('console', (m) => { const t = m.text(); if (t.includes('console.error') || t.includes('Error')) console.log('LOG', t.slice(0,600)); });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0,400)));
  await page.addInitScript(() => {
    window.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'flash-app-error') console.error('[flash-app-error]', JSON.stringify(e.data.payload).slice(0,600));
    });
  });
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await browser.close();
})();

