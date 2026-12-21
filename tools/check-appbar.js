const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await enableDemo(page);
  await page.evaluate(async () => {
    const site = await import('/preview/assets/site.js');
    await site.saveSiteSettings({ siteName: '码上分享', siteIntro: '一个专注邀请码分享的小站', initialized: true, showSiteBar: true });
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: OUT + '/30-PC-应用栏-站点信息与搜索图标.png' });
  console.log('  应用栏截图完成');
  console.log('  顶栏站点信息:', JSON.stringify(await page.getByTestId('appbar-site').innerText().catch(() => '(none)')));
  console.log('  搜索图标可见:', await page.getByTestId('appbar-search').isVisible().catch(() => false));
  console.log('  内容区信息条(PC应隐藏):', await page.getByTestId('site-bar').isVisible().catch(() => false));
  // 点击搜索图标 → 聚焦搜索框
  await page.getByTestId('appbar-search').click();
  await page.waitForTimeout(900);
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-testid'));
  console.log('  点击搜索图标后焦点:', focused);
  await page.screenshot({ path: OUT + '/31-PC-搜索图标聚焦搜索框.png' });
  // 移动端检查：底部栏保持原样
  const mctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const m = await mctx.newPage();
  await m.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await m.waitForTimeout(2200);
  console.log('  移动端 顶栏站点信息(应隐藏):', await m.getByTestId('appbar-site').isVisible().catch(() => false));
  console.log('  移动端 搜索图标(应隐藏):', await m.getByTestId('appbar-search').isVisible().catch(() => false));
  console.log('  移动端 内容区信息条(应显示):', await m.getByTestId('site-bar').isVisible().catch(() => false));
  const navBox = await m.getByTestId('tabbar').boundingBox();
  console.log('  移动端 导航栏位置 y:', Math.round(navBox.y), '(应靠底部)');
  await m.screenshot({ path: OUT + '/32-移动端-底部导航保持原样.png' });
  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();

