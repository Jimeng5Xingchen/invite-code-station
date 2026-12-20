const { chromium } = require('/usr/local/lib/node_modules/playwright');

const URL = 'https://jimeng5xingchen.github.io/invite-code-station/';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForSelector('[data-testid="tab-library"]', { timeout: 45000 });
      console.log('尝试', attempt, '：已自动登录演示账号，进入码库');
      await page.waitForTimeout(2500);
      await page.screenshot({ path: '/workspace/shots/live-01-library.png' });
      await page.getByTestId('tab-profile').click();
      await page.waitForTimeout(1800);
      console.log('用户ID码:', JSON.stringify(await page.getByTestId('profile-user-id').innerText().catch(() => '(none)')));
      console.log('通知入口:', JSON.stringify(await page.getByTestId('profile-notification-entry').innerText().catch(() => '(none)')));
      await page.screenshot({ path: '/workspace/shots/live-02-profile.png' });
      await page.getByTestId('profile-admin-entry').click();
      await page.waitForTimeout(2000);
      console.log('管理台标签:', JSON.stringify(await page.locator('[data-testid^="admin-tab-"]').allTextContents()));
      await page.screenshot({ path: '/workspace/shots/live-03-admin.png' });
      await page.getByTestId('admin-tab-mail').click();
      await page.waitForTimeout(1500);
      console.log('邮件面板可见:', await page.getByTestId('admin-mail-panel').isVisible().catch(() => false));
      await page.screenshot({ path: '/workspace/shots/live-04-mail.png' });
      console.log('ERRORS', JSON.stringify(errors.slice(0, 5)));
      await ctx.close();
      break;
    } catch (e) {
      console.log('尝试', attempt, '失败:', String(e.message).split('\n')[0]);
      await ctx.close();
    }
  }
  await browser.close();
})();

