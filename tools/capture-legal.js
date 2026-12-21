const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });

  // 移动端
  {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2400);
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelector('[data-testid="profile-about-entry"]').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    await page.screenshot({ path: OUT + '/70-我的-关于与协议入口.png' });
    console.log('  70-我的-关于与协议入口');

    await page.getByTestId('profile-about-entry').click(); await page.waitForTimeout(900);
    await page.screenshot({ path: OUT + '/71-关于页.png' });
    console.log('  71-关于页');

    await page.getByTestId('legal-go-privacy').click(); await page.waitForTimeout(700);
    await page.screenshot({ path: OUT + '/72-隐私协议页.png' });
    console.log('  72-隐私协议页');
    await page.getByTestId('legal-back').click(); await page.waitForTimeout(600);

    await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1500);
    await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelector('[data-testid="site-agreement-privacy"]').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(500);
    await page.screenshot({ path: OUT + '/73-管理台-站点设置-关于页与协议.png' });
    console.log('  73-管理台-站点设置-关于页与协议');
    await page.close();
  }

  // PC
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2400);
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1200);
    await page.screenshot({ path: OUT + '/74-PC-我的-关于与协议入口.png' });
    console.log('  74-PC-我的-关于与协议入口');
    await page.getByTestId('profile-about-entry').click(); await page.waitForTimeout(900);
    await page.screenshot({ path: OUT + '/75-PC-关于页.png' });
    console.log('  75-PC-关于页');
    await page.close();
  }

  await browser.close();
})();