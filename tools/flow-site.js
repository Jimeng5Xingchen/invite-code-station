const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  const shot = async (n) => { await page.screenshot({ path: '/workspace/shots/g-' + n + '.png' }); console.log('  [shot]', n); };

  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);

  console.log('A. 未初始化 + 未登录 → 部署引导');
  await page.evaluate(async () => {
    await window.lingguang.db.execute({ sql: "DELETE FROM app_documents WHERE scope = 'settings' AND id = 'site'", binds: [] });
    localStorage.removeItem('invite_station_session_v1');
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2400);
  console.log('  引导可见:', await page.getByTestId('wizard-steps').isVisible().catch(() => false));
  await shot('01-wizard-step1');
  await page.getByTestId('wizard-site-name').fill('码上分享');
  await page.getByTestId('wizard-site-intro').fill('一个专注邀请码分享的小站');
  await page.getByTestId('wizard-logo').click();
  await page.waitForTimeout(1400);
  await page.getByTestId('wizard-next').click();
  await page.waitForTimeout(700);
  await shot('02-wizard-step2');
  await page.getByTestId('wizard-username').fill('owner');
  await page.getByTestId('wizard-password').fill('owner123');
  await page.getByTestId('wizard-password-confirm').fill('owner123');
  await page.getByTestId('wizard-next').click();
  await page.waitForTimeout(700);
  await shot('03-wizard-step3');
  await page.getByTestId('wizard-finish').click();
  await page.waitForTimeout(2200);
  await shot('04-wizard-done');
  const doneVisible = await page.getByTestId('wizard-enter').isVisible().catch(() => false);
  console.log('  完成页:', doneVisible);
  if (doneVisible) { await page.getByTestId('wizard-enter').click(); await page.waitForTimeout(1600); }
  const bar = await page.getByTestId('site-bar').innerText().catch(() => '(none)');
  console.log('  码库页站点信息条:', JSON.stringify(bar));
  const siteName = await page.evaluate(async () => {
    const mod = await import('/preview/assets/site.js');
    const s = await mod.getSiteSettings();
    return { name: s.siteName, logo: !!s.siteLogo, initialized: s.initialized };
  });
  console.log('  站点设置:', JSON.stringify(siteName));

  console.log('B. 已初始化 + 未登录 → 登录页');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const brand = await page.getByTestId('site-brand').innerText().catch(() => '(none)');
  console.log('  品牌区:', JSON.stringify(brand));
  console.log('  验证码登录入口(邮件未启用应隐藏):', await page.getByTestId('auth-way-root').isVisible().catch(() => false));
  console.log('  忘记密码入口(应隐藏):', await page.getByTestId('auth-forgot').isVisible().catch(() => false));
  await shot('05-login');

  console.log('C. 开启邮件通道 → 验证码入口出现');
  await page.evaluate(async () => {
    const mod = await import('/preview/assets/notify.js');
    await mod.saveEmailSettings({ enabled: true, channel: 'http', httpEndpoint: 'http://127.0.0.1:9/mail' });
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  console.log('  验证码登录入口:', await page.getByTestId('auth-way-root').isVisible().catch(() => false));
  console.log('  忘记密码入口:', await page.getByTestId('auth-forgot').isVisible().catch(() => false));
  await page.getByTestId('auth-way-code').click();
  await page.waitForTimeout(600);
  await shot('06-login-code');
  await page.getByTestId('auth-forgot').click();
  await page.waitForTimeout(700);
  await shot('07-forgot');

  console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
  await browser.close();
})();

