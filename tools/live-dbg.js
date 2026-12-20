const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on('console', (m) => console.log('CONSOLE[' + m.type() + ']', m.text().slice(0, 300)));
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
  page.on('requestfailed', (r) => console.log('REQFAIL', r.url().slice(-60), r.failure() && r.failure().errorText));
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url().slice(-60)); });
  await page.goto('https://jimeng5xingchen.github.io/invite-code-station/', { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(8000);
  console.log('BODY LEN:', await page.evaluate(() => document.body.innerHTML.length));
  await browser.close();
})();

