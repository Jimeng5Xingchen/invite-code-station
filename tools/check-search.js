const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type()==='error') errors.push(m.text()); });
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await enableDemo(page);
  await page.evaluate(async () => {
    const site = await import('/preview/assets/site.js');
    await site.saveSiteSettings({ siteName: '码上分享', siteIntro: '一个专注邀请码分享的小站', initialized: true });
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: OUT + '/30-PC-应用栏-站点信息与搜索图标.png' });
  console.log('  内容区搜索行(PC应隐藏):', await page.locator('.nf-library-search').isVisible().catch(() => false));

  console.log('  点击搜索图标 → 展开输入框');
  await page.getByTestId('appbar-search').click();
  await page.waitForTimeout(700);
  console.log('  搜索输入框可见:', await page.getByTestId('appbar-search-input').isVisible().catch(() => false));
  await page.getByTestId('appbar-search-input').fill('视频');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '/31-PC-搜索图标-展开筛选.png' });
  const items = await page.locator('[data-testid^="copy-"]').count();
  const titles = await page.locator('[data-testid^="copy-"]').allTextContents().catch(() => []);
  console.log('  顶栏搜索后列表条数:', items, JSON.stringify(titles));
  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();

