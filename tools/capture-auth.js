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
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: OUT + '/36-登录页-用户名或邮箱.png' });
  console.log('  登录页截图完成');
  await page.getByTestId('auth-mode-register').click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/37-注册页-可绑定邮箱.png' });
  console.log('  注册页截图完成');
  await browser.close();
})();

