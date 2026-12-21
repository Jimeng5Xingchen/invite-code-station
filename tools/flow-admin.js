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
  const toastText = async () => (await page.locator('[data-testid^="toast-"]').allTextContents().catch(() => [])).join(' | ');

  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1400);

  console.log('1. 用户管理面板');
  await page.getByTestId('admin-tab-users').click(); await page.waitForTimeout(900);
  console.log('   面板可见:', await page.getByTestId('admin-users-panel').isVisible().catch(() => false));
  console.log('   用户卡数量:', await page.locator('[data-testid^="admin-user-card-"]').count());
  console.log('   操作按钮:', JSON.stringify(await page.locator('[data-testid^="admin-user-"]').evaluateAll((els) => els.map(e => e.getAttribute('data-testid')).slice(0, 14))));

  console.log('2. 创建用户');
  await page.getByTestId('admin-user-create').click(); await page.waitForTimeout(500);
  await page.getByTestId('admin-user-new-username').fill('created_user');
  await page.getByTestId('admin-user-new-nickname').fill('新建用户');
  await page.getByTestId('admin-user-new-password').fill('create123');
  await page.getByTestId('admin-user-new-email').fill('created@example.com');
  await page.getByTestId('admin-user-new-submit').click(); await page.waitForTimeout(1800);
  console.log('   提示:', JSON.stringify(await toastText()));
  console.log('   用户卡数量:', await page.locator('[data-testid^="admin-user-card-"]').count());

  console.log('3. 封禁用户');
  const banBtn = page.locator('[data-testid^="admin-user-ban-"]').first();
  await banBtn.click(); await page.waitForTimeout(700);
  console.log('   封禁弹窗:', await page.getByTestId('confirm-admin-user-ban-confirm').isVisible().catch(() => false));
  await page.getByTestId('confirm-admin-user-ban-confirm').click(); await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()));
  console.log('   已封禁标记:', await page.locator('text=已封禁').count());

  console.log('4. 修改用户昵称');
  await page.locator('[data-testid^="admin-user-edit-"]').first().click(); await page.waitForTimeout(600);
  await page.getByTestId('admin-user-edit-nickname').fill('改过的昵称');
  await page.getByTestId('admin-user-edit-save').click(); await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()));

  console.log('5. 封禁后无法登录');
  const banned = await page.evaluate(async () => {
    const mod = await import('/preview/assets/site.js');
    const r = await window.lingguang.db.query({ sql: 'SELECT id FROM users WHERE username = ?', binds: ['linlin'] });
    await mod.setBanned(r.data[0].id, true, '测试封禁');
    return r.data[0].id;
  });
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2200);
  await page.getByTestId('auth-username').fill('linlin');
  await page.getByTestId('auth-password').fill('preview');
  await page.getByTestId('auth-submit').click(); await page.waitForTimeout(1600);
  console.log('   登录提示:', JSON.stringify(await toastText()));

  console.log('6. 站点设置 · 邮箱白名单');
  await page.evaluate(async () => {
    const mod = await import('/preview/assets/site.js');
    await mod.setBanned((await window.lingguang.db.query({ sql: 'SELECT id FROM users WHERE username = ?', binds: ['linlin'] })).data[0].id, false);
  });
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2000);
  await page.getByTestId('auth-username').fill('linlin');
  await page.getByTestId('auth-password').fill('preview');
  await page.getByTestId('auth-submit').click(); await page.waitForTimeout(1600);
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1300);
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(900);
  await page.getByTestId('site-wl-input').fill('@company.com');
  await page.getByTestId('site-wl-add').click(); await page.waitForTimeout(500);
  await page.getByTestId('site-wl-input').fill('user+tag@other.com');
  await page.getByTestId('site-wl-add').click(); await page.waitForTimeout(500);
  console.log('   白名单项:', JSON.stringify(await page.getByTestId('site-wl-list').innerText().catch(() => '(none)')));
  await page.getByTestId('site-wl-only').click(); await page.waitForTimeout(400);
  await page.getByTestId('site-save').click(); await page.waitForTimeout(1200);
  console.log('   提示:', JSON.stringify(await toastText()));
  console.log('   开关状态:', await page.getByTestId('site-wl-only').getAttribute('aria-checked'));

  console.log('7. 非白名单邮箱注册被拒');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2000);
  await page.getByTestId('auth-mode-register').click(); await page.waitForTimeout(500);
  await page.getByTestId('auth-username').fill('blocked_user');
  await page.getByTestId('auth-reg-email').fill('blocked@gmail.com');
  await page.getByTestId('auth-password').fill('block123');
  await page.getByTestId('auth-submit').click(); await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()));

  console.log('8. 白名单邮箱注册通过');
  await page.getByTestId('auth-reg-email').fill('someone@company.com');
  await page.getByTestId('auth-submit').click(); await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()));

  console.log('ERRORS', JSON.stringify(errors.slice(0,4)));
  await browser.close();
})();

