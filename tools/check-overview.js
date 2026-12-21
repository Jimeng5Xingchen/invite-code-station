const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  for (const vp of [{w:1440,h:900,n:'PC'},{w:420,h:860,n:'MOBILE'}]) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
  await enableDemo(page);
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
    await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1400);
    const tabs = await page.locator('[data-testid^="admin-tab-"]').allTextContents();
    console.log(vp.n + ' 管理台标签:', JSON.stringify(tabs));
    await page.getByTestId('admin-tab-overview').click(); await page.waitForTimeout(1400);
    await page.screenshot({ path: OUT + '/34-' + vp.n + '-管理台-数据概括.png' });
    const panel = await page.getByTestId('admin-overview-panel').innerText().catch(() => '(none)');
    console.log(vp.n + ' 数据概括:', JSON.stringify(panel.slice(0, 150)));
    console.log(vp.n + ' ERRORS', JSON.stringify(errors.slice(0,3)));
    await page.close();
  }
  await browser.close();
})();

