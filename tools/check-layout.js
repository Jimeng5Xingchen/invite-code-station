const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await enableDemo(page);
  // 站点初始化 + 开启邮件通道 + 绑定邮箱
  await page.evaluate(async () => {
    const site = await import('/preview/assets/site.js');
    await site.saveSiteSettings({ siteName: '码上分享', siteIntro: '一个专注邀请码分享的小站', initialized: true });
    const notify = await import('/preview/assets/notify.js');
    await notify.saveEmailSettings({ enabled: true, channel: 'http', httpEndpoint: 'http://127.0.0.1:8080/__no_mail__' });
    await notify.saveUserPref('u-lin', { email: 'linlin@example.com' });
    localStorage.removeItem('invite_station_session_v1');
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('auth-way-code').click();
  await page.waitForTimeout(600);
  await page.getByTestId('auth-email').fill('linlin@example.com');
  await page.screenshot({ path: '/workspace/shots/j-01-code-login.png' });
  console.log('验证码登录模式截图完成');
  // 切到注册
  await page.getByTestId('auth-mode-register').click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: '/workspace/shots/j-02-register.png' });
  console.log('注册模式截图完成');
  // 切回登录 + 忘记密码
  await page.getByTestId('auth-mode-login').click();
  await page.waitForTimeout(500);
  await page.getByTestId('auth-forgot').click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: '/workspace/shots/j-03-forgot.png' });
  console.log('忘记密码截图完成');
  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();

