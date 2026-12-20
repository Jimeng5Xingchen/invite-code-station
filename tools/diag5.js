const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 420, height: 860 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0,300)));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const out = await page.evaluate(async () => {
    const r = await window.lingguang.db.query({ sql: 'SELECT id, username, password FROM users', binds: [] });
    const mod = await import('/preview/assets/site.js');
    const res = await mod.changePassword(r.data[0].id, 'owner123', 'newpass456');
    const r2 = await window.lingguang.db.query({ sql: 'SELECT id, username, password FROM users', binds: [] });
    return { before: r.data, res, after: r2.data };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();

