const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  const shot = async (n) => { await page.screenshot({ path: '/workspace/shots/h-' + n + '.png' }); console.log('  [shot]', n); };

  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await enableDemo(page);

  console.log('A. 引导 → 完成页 → 进入站点');
  await page.evaluate(async () => {
    await window.lingguang.db.execute({ sql: "DELETE FROM app_documents WHERE scope = 'settings' AND id = 'site'", binds: [] });
    localStorage.removeItem('invite_station_session_v1');
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2400);
  await page.getByTestId('wizard-site-name').fill('码上分享');
  await page.getByTestId('wizard-next').click();
  await page.waitForTimeout(500);
  await page.getByTestId('wizard-username').fill('owner');
  await page.getByTestId('wizard-password').fill('owner123');
  await page.getByTestId('wizard-password-confirm').fill('owner123');
  await page.getByTestId('wizard-next').click();
  await page.waitForTimeout(500);
  await page.getByTestId('wizard-finish').click();
  await page.waitForTimeout(2000);
  console.log('  完成页:', await page.getByTestId('wizard-enter').isVisible().catch(() => false));
  await shot('01-wizard-done');
  await page.getByTestId('wizard-enter').click();
  await page.waitForTimeout(1800);
  console.log('  进入站点后码库页:', await page.getByTestId('site-bar').isVisible().catch(() => false));

  console.log('B. 用户设置 → 修改密码');
  await page.getByTestId('tab-profile').click();
  await page.waitForTimeout(1000);
  await page.getByTestId('profile-settings-entry').click();
  await page.waitForTimeout(1200);
  await shot('02-settings');
  const secVisible = await page.getByTestId('account-security-card').isVisible().catch(() => false);
  console.log('  改密码卡片可见:', secVisible);
  await page.getByTestId('account-old-password').fill('owner123');
  await page.getByTestId('account-new-password').fill('newpass456');
  await page.getByTestId('account-confirm-password').fill('newpass456');
  await page.getByTestId('account-password-submit').click();
  await page.waitForTimeout(1500);
  await shot('03-password-changed');
  const pwOk = await page.evaluate(async () => {
    const mod = await import('/preview/assets/site.js');
    const r = await window.lingguang.db.query({ sql: "SELECT id, username, password FROM users WHERE username = 'owner'", binds: [] });
    const row = r.data[0];
    const good = await mod.verifyPassword(row.id, 'newpass456');
    const bad = await mod.verifyPassword(row.id, 'owner123');
    return { good: good.ok, bad: bad.ok };
  });
  console.log('  新密码校验:', JSON.stringify(pwOk));

  console.log('C. 管理台 → 站点设置');
  await page.getByTestId('settings-back').click();
  await page.waitForTimeout(800);
  await page.getByTestId('profile-admin-entry').click();
  await page.waitForTimeout(1300);
  await page.getByTestId('admin-tab-site').click();
  await page.waitForTimeout(1000);
  await shot('04-admin-site');
  await page.getByTestId('site-name').fill('码上分享 · 邀请码');
  await page.getByTestId('site-intro').fill('改过的站点介绍');
  await page.getByTestId('site-logo').click();
  await page.waitForTimeout(1400);
  await page.getByTestId('site-show-bar').click();
  await page.waitForTimeout(300);
  await page.getByTestId('site-save').click();
  await page.waitForTimeout(1200);
  await shot('05-site-saved');
  const saved = await page.evaluate(async () => {
    const mod = await import('/preview/assets/site.js');
    const s = await mod.getSiteSettings();
    return { name: s.siteName, intro: s.siteIntro, logo: !!s.siteLogo, bar: s.showSiteBar };
  });
  console.log('  保存结果:', JSON.stringify(saved));

  console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
  await browser.close();
})();

