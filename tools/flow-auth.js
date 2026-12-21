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
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);

  const toastText = async () => (await page.locator('[data-testid^="toast-"]').allTextContents().catch(() => [])).join(' | ');

  console.log('1. 用用户名登录');
  await page.getByTestId('auth-username').fill('linlin');
  await page.getByTestId('auth-password').fill('preview');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()), '| 已登录:', await page.getByTestId('tab-library').isVisible().catch(() => false));

  console.log('2. 给该账号绑定邮箱');
  await page.evaluate(async () => {
    const notify = await import('/preview/assets/notify.js');
    await notify.saveUserPref('u-lin', { email: 'linlin@example.com' });
  });

  console.log('3. 用邮箱登录');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('auth-username').fill('linlin@example.com');
  await page.getByTestId('auth-password').fill('preview');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()), '| 已登录:', await page.getByTestId('tab-library').isVisible().catch(() => false));

  console.log('4. 用邮箱注册新账号');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('auth-mode-register').click();
  await page.waitForTimeout(600);
  await page.getByTestId('auth-username').fill('newbie');
  await page.getByTestId('auth-reg-email').fill('newbie@example.com');
  await page.getByTestId('auth-nickname').fill('新同学');
  await page.getByTestId('auth-password').fill('newbie123');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(1800);
  console.log('   提示:', JSON.stringify(await toastText()), '| 已登录:', await page.getByTestId('tab-library').isVisible().catch(() => false));

  console.log('5. 新账号用邮箱登录');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('auth-username').fill('newbie@example.com');
  await page.getByTestId('auth-password').fill('newbie123');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()), '| 已登录:', await page.getByTestId('tab-library').isVisible().catch(() => false));

  console.log('6. 邮箱重复注册应报错');
  await page.evaluate(() => localStorage.removeItem('invite_station_session_v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('auth-mode-register').click();
  await page.waitForTimeout(500);
  await page.getByTestId('auth-username').fill('other');
  await page.getByTestId('auth-reg-email').fill('newbie@example.com');
  await page.getByTestId('auth-password').fill('other123');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()));

  console.log('7. 用不存在的邮箱登录');
  await page.getByTestId('auth-mode-login').click(); await page.waitForTimeout(400);
  await page.getByTestId('auth-username').fill('nobody@example.com');
  await page.getByTestId('auth-password').fill('whatever');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await toastText()));

  console.log('ERRORS', JSON.stringify(errors.slice(0,5)));
  await browser.close();
})();

