const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const shot = async (page, n) => { await page.screenshot({ path: OUT + '/' + n + '.png' }); console.log('  ', n); };
  const ensure = async (page, id, want) => {
    const el = page.getByTestId(id);
    const cur = (await el.getAttribute('aria-checked')) === 'true';
    if (cur !== want) { await el.click(); await page.waitForTimeout(400); }
  };

  // ---- 移动端 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
  await enableDemo(page);
    await page.getByTestId('tab-profile').click();
    await page.waitForTimeout(1000);
    await shot(page, '01-我的-通知入口与未读角标');
    await page.getByTestId('profile-notification-entry').click();
    await page.waitForTimeout(1600);
    await shot(page, '02-通知中心-公告与到期提醒');
    await page.getByTestId('mail-sub-email').fill('linlin@example.com');
    await page.getByTestId('mail-sub-email-save').click();
    await page.waitForTimeout(1000);
    await ensure(page, 'mail-sub-enabled', true);
    await page.waitForTimeout(600);
    await page.evaluate(() => document.querySelector('[data-testid="mail-subscription-card"]').scrollIntoView({block:'center'}));
    await page.waitForTimeout(400);
    await shot(page, '03-通知中心-邮件订阅');
    await page.getByTestId('notification-back').click();
    await page.waitForTimeout(700);
    await page.getByTestId('profile-admin-entry').click();
    await page.waitForTimeout(1300);
    await shot(page, '04-管理台-新增邮件与规则标签');
    await page.getByTestId('admin-tab-mail').click();
    await page.waitForTimeout(1000);
    await ensure(page, 'mail-enabled', true);
    await page.getByTestId('mail-host').fill('smtp.example.com');
    await page.getByTestId('mail-username').fill('no-reply@example.com');
    await page.getByTestId('mail-password').fill('secret-token');
    await page.getByTestId('mail-from-address').fill('no-reply@example.com');
    await page.getByTestId('mail-save').click();
    await page.waitForTimeout(1100);
    await shot(page, '05-管理台-邮箱配置');
    await page.getByTestId('admin-mail-rule').scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await shot(page, '06-管理台-通知规则');
    await page.getByTestId('admin-tab-notifications').click();
    await page.waitForTimeout(900);
    await page.getByTestId('admin-notification-create').click();
    await page.waitForTimeout(600);
    await page.getByTestId('admin-notification-modal-title').fill('新功能上线通知');
    await page.getByTestId('admin-notification-modal-content').fill('批量粘贴与链接型邀请码已上线，欢迎体验。');
    await page.getByTestId('admin-notification-modal-save').click();
    await page.waitForTimeout(1600);
    await shot(page, '07-管理台-发布通知');
    await page.getByTestId('admin-tab-mail').click();
    await page.waitForTimeout(800);
    await page.getByTestId('admin-mail-log').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await shot(page, '08-管理台-发信记录');
    await page.close();
  }

  // ---- PC ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await shot(page, '09-PC-顶部导航与居中限宽');
    await page.getByTestId('tab-profile').click();
    await page.waitForTimeout(1000);
    await shot(page, '10-PC-我的-双列入口');
    await page.getByTestId('profile-notification-entry').click();
    await page.waitForTimeout(1600);
    await shot(page, '11-PC-通知中心-双列列表');
    await page.getByTestId('notification-back').click();
    await page.waitForTimeout(700);
    await page.getByTestId('profile-admin-entry').click();
    await page.waitForTimeout(1300);
    await page.getByTestId('admin-tab-mail').click();
    await page.waitForTimeout(1000);
    await shot(page, '12-PC-管理台-邮件与规则');
    await page.close();
  }

  await browser.close();
})();

