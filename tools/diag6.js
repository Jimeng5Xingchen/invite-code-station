const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0,300)));
  page.on('console', (m) => { if (m.type()==='error') console.log('ERR', m.text().slice(0,300)); });
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => ({
    body: (document.body.innerText||'').slice(0,150),
    tabs: [...document.querySelectorAll('[data-testid^="tab-"]')].map(e=>e.getAttribute('data-testid')),
    overview: !!document.querySelector('[data-testid="appbar-overview"]'),
  }));
  console.log(JSON.stringify(info));
  await browser.close();
})();

