const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const shot = async (page, n) => { await page.screenshot({ path: OUT + '/' + n + '.png' }); console.log('  ', n); };

  // ---- 移动端 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
  await enableDemo(page);
    // 触发部署引导
    await page.evaluate(async () => {
      await window.lingguang.db.execute({ sql: "DELETE FROM app_documents WHERE scope = 'settings' AND id = 'site'", binds: [] });
      localStorage.removeItem('invite_station_session_v1');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(2400);
    await page.getByTestId('wizard-site-name').fill('码上分享');
    await page.getByTestId('wizard-site-intro').fill('一个专注邀请码分享的小站');
    await page.getByTestId('wizard-logo').click();
    await page.waitForTimeout(1300);
    await shot(page, '13-部署引导-站点信息');
    await page.getByTestId('wizard-next').click(); await page.waitForTimeout(600);
    await page.getByTestId('wizard-username').fill('owner');
    await page.getByTestId('wizard-password').fill('owner123');
    await page.getByTestId('wizard-password-confirm').fill('owner123');
    await shot(page, '14-部署引导-管理员账号');
    await page.getByTestId('wizard-next').click(); await page.waitForTimeout(600);
    await shot(page, '15-部署引导-确认配置');
    await page.getByTestId('wizard-finish').click(); await page.waitForTimeout(1800);
    await shot(page, '16-部署引导-完成');
    await page.getByTestId('wizard-enter').click(); await page.waitForTimeout(1600);
    await shot(page, '17-码库页-站点信息条');

    // 登录页（退出）
    await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await shot(page, '18-登录页-站点品牌');
    // 开启邮件通道后再看验证码入口
    await page.evaluate(async () => {
      const notify = await import('/preview/assets/notify.js');
      await notify.saveEmailSettings({ enabled: true, channel: 'http', httpEndpoint: 'http://127.0.0.1:8080/__no_mail__' });
      await notify.saveUserPref('u-lin', { email: 'linlin@example.com' });
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await page.getByTestId('auth-way-code').click(); await page.waitForTimeout(600);
    await page.getByTestId('auth-email').fill('linlin@example.com');
    await shot(page, '19-登录页-邮箱验证码登录');
    await page.getByTestId('auth-mode-register').click(); await page.waitForTimeout(700);
    await shot(page, '19b-登录页-注册模式');
    await page.getByTestId('auth-mode-login').click(); await page.waitForTimeout(500);
    await page.getByTestId('auth-way-code').click(); await page.waitForTimeout(500);
    await page.getByTestId('auth-forgot').click(); await page.waitForTimeout(700);
    await shot(page, '20-登录页-忘记密码');

    // 登录 → 用户设置 → 修改密码
    await page.getByTestId('forgot-cancel').click(); await page.waitForTimeout(600);
    await page.getByTestId('auth-way-password').click(); await page.waitForTimeout(500);
    await page.getByTestId('auth-username').fill('linlin');
    await page.getByTestId('auth-password').fill('preview');
    await page.getByTestId('auth-submit').click(); await page.waitForTimeout(1800);
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
    await page.getByTestId('profile-settings-entry').click(); await page.waitForTimeout(1200);
    await page.evaluate(() => document.querySelector('[data-testid="account-security-card"]').scrollIntoView({block:'center'}));
    await page.waitForTimeout(400);
    await shot(page, '21-用户设置-修改密码与账号邮箱');

    // 管理台 → 站点设置
    await page.getByTestId('settings-back').click(); await page.waitForTimeout(800);
    await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1300);
    await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(1000);
    await page.getByTestId('site-logo').click(); await page.waitForTimeout(1300);
    await shot(page, '22-管理台-站点设置');
    await page.close();
  }

  // ---- PC ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await shot(page, '23-PC-码库页-站点信息条');
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1000);
    await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1300);
    await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(1000);
    await shot(page, '24-PC-管理台-站点设置');
    await page.close();
  }

  await browser.close();
})();

