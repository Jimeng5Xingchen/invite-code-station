const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await enableDemo(page);
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1400);
  await page.getByTestId('admin-tab-users').click(); await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + '/40-管理台-用户管理.png' });
  console.log('  用户管理截图完成');
  await page.getByTestId('admin-user-create').click(); await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '/41-管理台-创建用户.png' });
  console.log('  创建用户截图完成');
  await page.getByTestId('admin-user-new-cancel').click(); await page.waitForTimeout(400);
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(900);
  await page.getByTestId('site-wl-input').fill('@company.com');
  await page.getByTestId('site-wl-add').click(); await page.waitForTimeout(400);
  await page.getByTestId('site-wl-input').fill('user+tag@other.com');
  await page.getByTestId('site-wl-add').click(); await page.waitForTimeout(400);
  await page.getByTestId('site-wl-only').click(); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('[data-testid="site-wl-list"]').scrollIntoView({block:'center'}));
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/42-站点设置-邮箱白名单.png' });
  console.log('  邮箱白名单截图完成');
  await browser.close();
})();

