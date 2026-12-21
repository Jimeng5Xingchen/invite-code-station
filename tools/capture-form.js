const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2400);

  // 发布页 · 折叠态
  await page.getByTestId('tab-publish').click(); await page.waitForTimeout(1000);
  await page.evaluate(() => document.querySelector('[data-testid="publish-form-select"]').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/76-发布页-邀请码形式选择.png' });
  console.log('  76-发布页-邀请码形式选择');

  // 展开浮层
  await page.getByTestId('publish-form-trigger').click(); await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/77-发布页-邀请码形式浮层展开.png' });
  console.log('  77-发布页-邀请码形式浮层展开');
  await page.getByTestId('publish-form-option-redeem').click(); await page.waitForTimeout(400);

  // 发布一个兑换码
  await page.getByTestId('publish-code').fill('REDEMPTION2026');
  await page.getByTestId('publish-desc').fill('这是一个兑换码');
  await page.getByTestId('publish-submit').click(); await page.waitForTimeout(1800);

  // 码库徽章
  await page.getByTestId('tab-library').click(); await page.waitForTimeout(2000);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('div')].find((d) => (d.textContent || '').includes('REDEMPTION2026') && d.querySelector('[class*="border-dashed"]'));
    if (el) el.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/78-码库-兑换码徽章.png' });
  console.log('  78-码库-兑换码徽章');

  // 管理台活动管理
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1600);
  await page.getByTestId('admin-tab-activities').click(); await page.waitForTimeout(1000);
  await page.screenshot({ path: OUT + '/79-管理台-活动管理-已移除码管理.png' });
  console.log('  79-管理台-活动管理-已移除码管理');

  await browser.close();
})();