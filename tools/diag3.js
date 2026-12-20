const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 420, height: 860 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0,300)));
  page.on('console', (m) => { if (m.type()==='error') console.log('ERR', m.text().slice(0,200)); });
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => ({
    rootLen: document.getElementById('root').innerHTML.length,
    body: (document.body.innerText || '').slice(0, 300),
    hasSiteBrand: !!document.querySelector('[data-testid="site-brand"]'),
    hasBoot: !!document.querySelector('[data-testid="boot-loading"]'),
  }));
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();

