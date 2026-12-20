const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 420, height: 860 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0,300)));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const before = await page.evaluate(async () => {
    const r = await window.lingguang.db.query({ sql: 'SELECT scope, id, data FROM app_documents', binds: [] });
    return r.data;
  });
  console.log('BEFORE:', JSON.stringify(before));
  await page.evaluate(async () => {
    await window.lingguang.db.execute({ sql: "DELETE FROM app_documents WHERE scope = 'settings' AND id = 'site'", binds: [] });
    localStorage.removeItem('invite_station_session_v1');
  });
  const mid = await page.evaluate(async () => {
    const r = await window.lingguang.db.query({ sql: 'SELECT scope, id FROM app_documents', binds: [] });
    return r.data;
  });
  console.log('AFTER DELETE:', JSON.stringify(mid));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2400);
  const after = await page.evaluate(async () => {
    const r = await window.lingguang.db.query({ sql: 'SELECT scope, id FROM app_documents', binds: [] });
    const mod = await import('/preview/assets/site.js');
    return { rows: r.data, init: await mod.isSiteInitialized(), body: document.body.innerText.slice(0, 160) };
  });
  console.log('AFTER RELOAD:', JSON.stringify(after));
  await browser.close();
})();

