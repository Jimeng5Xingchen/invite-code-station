const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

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
  await page.screenshot({ path: OUT + '/38-登录页-切换回到上方.png' });
  console.log('  登录页截图完成');
  // 检查切换位置
  const order = await page.evaluate(() => {
    const mode = document.querySelector('[data-testid="auth-mode-root"]');
    const first = document.querySelector('[data-testid="auth-username"]');
    if (!mode || !first) return null;
    return { modeTop: Math.round(mode.getBoundingClientRect().top), inputTop: Math.round(first.getBoundingClientRect().top) };
  });
  console.log('  位置:', JSON.stringify(order), '(切换应在输入框上方)');
  // 登录 → 我的 → 看 ID 码
  await page.getByTestId('auth-username').fill('linlin');
  await page.getByTestId('auth-password').fill('preview');
  await page.getByTestId('auth-submit').click();
  await page.waitForTimeout(1800);
  await page.getByTestId('tab-profile').click();
  await page.waitForTimeout(1400);
  const badge = await page.getByTestId('profile-user-id').innerText().catch(() => '(none)');
  const title = await page.getByTestId('profile-user-id').getAttribute('title').catch(() => '');
  console.log('  ID 码:', JSON.stringify(badge), '| 提示:', JSON.stringify(title));
  await page.screenshot({ path: OUT + '/39-我的-用户ID码.png' });
  console.log('ERRORS', JSON.stringify(errors.slice(0,3)));
  await browser.close();
})();

