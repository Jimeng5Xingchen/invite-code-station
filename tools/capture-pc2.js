const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const shot = async (page, n) => { await page.screenshot({ path: OUT + '/' + n + '.png' }); console.log('  ', n); };

  // 造一条发信记录用于展示折叠行
  const seed = async (page) => page.evaluate(async () => {
    const notify = await import('/preview/assets/notify.js');
    await notify.saveEmailSettings({ enabled: true, channel: 'queue', host: 'smtp.example.com' });
    await notify.enqueueEmail({ recipient: 'linlin@example.com', subject: '【系统公告】新功能上线通知', body: '批量粘贴与链接型邀请码已上线。', type: 'announcement' });
    await notify.enqueueEmail({ recipient: 'qi@example.com', subject: '【状态】系统例行维护', body: '今晚 23:00 维护。', type: 'status' });
  });

  // ---- PC ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
  await enableDemo(page);
    await seed(page);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await shot(page, '25-PC-码库页-全宽自适应');
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1000);
    await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1400);
    await page.getByTestId('admin-tab-mail').click(); await page.waitForTimeout(1200);
    await shot(page, '26-PC-管理台-邮件与规则-平铺');
    await page.evaluate(() => document.querySelector('[data-testid="admin-mail-log"]').scrollIntoView({block:'center'}));
    await page.waitForTimeout(500);
    await shot(page, '27-PC-发信记录-折叠行');
    const toggle = page.locator('[data-testid^="log-toggle-"]').first();
    await toggle.click(); await page.waitForTimeout(500);
    await shot(page, '28-PC-发信记录-展开');
    await page.close();
  }

  // ---- 移动端 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await seed(page);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1000);
    await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1400);
    await page.getByTestId('admin-tab-mail').click(); await page.waitForTimeout(1200);
    await page.evaluate(() => document.querySelector('[data-testid="admin-mail-log"]').scrollIntoView({block:'center'}));
    await page.waitForTimeout(500);
    await shot(page, '29-移动端-发信记录-折叠行');
    await page.close();
  }

  await browser.close();
})();

