const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.evaluate(async () => {
    const site = await import('/preview/assets/site.js');
    await site.saveSiteSettings({ siteName: '码上分享', siteIntro: '一个专注邀请码分享的小站', initialized: true });
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const m = await page.evaluate(() => {
    const bar = document.querySelector('[data-testid="site-bar"]');
    const root = document.querySelector('.page-safe-top:not(.fixed)');
    const r = bar ? bar.getBoundingClientRect() : null;
    return {
      contPad: getComputedStyle(document.getElementById('container')).paddingTop,
      pagePad: root ? getComputedStyle(root).paddingTop : null,
      siteBarTop: r ? Math.round(r.top) : null,
    };
  });
  console.log('移动端:', JSON.stringify(m));
  await page.screenshot({ path: '/workspace/docs/screenshots/33-移动端-顶部无空隙.png' });
  console.log('  截图完成');
  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();

