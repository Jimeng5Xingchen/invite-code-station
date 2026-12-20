const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  const shot = async (n) => { await page.screenshot({ path: '/workspace/shots/i-' + n + '.png' }); console.log('  [shot]', n); };
  const readOtp = (purpose, email) => page.evaluate(async ([p, e]) => {
    const r = await window.lingguang.db.query({ sql: "SELECT data FROM app_documents WHERE scope = 'settings' AND id = ?", binds: [p + ':' + String(e).toLowerCase()] });
    return r.data.length ? JSON.parse(r.data[0].data).code : null;
  }, [purpose, email]);

  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);

  console.log('A. 初始化：站点已初始化 + 开启邮件通道 + 绑定邮箱');
  await page.evaluate(async () => {
    const site = await import('/preview/assets/site.js');
    await site.saveSiteSettings({ siteName: '码上分享', siteIntro: '专注邀请码分享', initialized: true });
    const notify = await import('/preview/assets/notify.js');
    await notify.saveEmailSettings({ enabled: true, channel: 'http', httpEndpoint: 'http://127.0.0.1:8080/__no_mail__' });
    await notify.saveUserPref('u-lin', { email: 'linlin@example.com' });
  });

  console.log('B. 退出登录 → 验证码登录');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('auth-way-code').click();
  await page.waitForTimeout(600);
  await page.getByTestId('auth-email').fill('linlin@example.com');
  await page.getByTestId('auth-code-send').click();
  await page.waitForTimeout(1600);
  await shot('01-code-sent');
  const code = await readOtp('login', 'linlin@example.com');
  console.log('  DB 中的验证码:', code);
  await page.getByTestId('auth-code').fill(code || '000000');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(2000);
  const loggedIn = await page.getByTestId('tab-library').isVisible().catch(() => false);
  console.log('  验证码登录成功:', loggedIn);
  await shot('02-logged-in');

  console.log('C. 退出 → 忘记密码 → 重置');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('auth-forgot').click();
  await page.waitForTimeout(700);
  await page.getByTestId('forgot-email').fill('linlin@example.com');
  await page.getByTestId('forgot-code-send').click();
  await page.waitForTimeout(1600);
  const rcode = await readOtp('reset', 'linlin@example.com');
  console.log('  DB 中的重置码:', rcode);
  await page.getByTestId('forgot-code').fill(rcode || '000000');
  await page.getByTestId('forgot-password').fill('reset789');
  await page.getByTestId('forgot-submit').click();
  await page.waitForTimeout(1800);
  const toasts = await page.locator('[data-testid^="toast-"]').allTextContents().catch(() => []);
  console.log('  提示:', JSON.stringify(toasts));
  await shot('03-password-reset');
  const pw = await page.evaluate(async () => {
    const r = await window.lingguang.db.query({ sql: "SELECT id FROM users WHERE username = 'linlin'", binds: [] });
    if (!r.data.length) return null;
    const mod = await import('/preview/assets/site.js');
    return { new: (await mod.verifyPassword(r.data[0].id, 'reset789')).ok, old: (await mod.verifyPassword(r.data[0].id, 'preview')).ok };
  });
  console.log('  重置结果(新密码/旧密码):', JSON.stringify(pw));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
  await browser.close();
})();

