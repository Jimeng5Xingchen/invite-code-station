const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2600);

  // 1) 默认关闭：空站
  await page.screenshot({ path: OUT + '/80-演示模式关闭-空站.png' });
  console.log('  80-演示模式关闭-空站');

  // 2) 管理台 → 站点设置 → 打开演示模式
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1600);
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(1000);
  await page.evaluate(() => document.querySelector('[data-testid="site-demo-mode"]').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/81-管理台-演示模式开关.png' });
  console.log('  81-管理台-演示模式开关');
  await page.getByTestId('site-demo-mode').click(); await page.waitForTimeout(400);
  await page.getByTestId('site-save').click(); await page.waitForTimeout(1600);
  await page.getByTestId('admin-back').click(); await page.waitForTimeout(900);

  // 3) 开启后：示例数据 + 演示徽章
  await page.getByTestId('tab-library').click(); await page.waitForTimeout(2000);
  await page.screenshot({ path: OUT + '/82-演示模式开启-示例数据.png' });
  console.log('  82-演示模式开启-示例数据');

  await browser.close();
})();