const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2600);

  const libCards = () => page.evaluate(() => document.querySelectorAll('[class*="border-dashed"]').length);

  console.log('1. 默认关闭：示例数据应隐藏');
  console.log('   码库示例码数量(应 0):', await libCards());
  console.log('   演示徽章(应 0):', await page.locator('[data-testid="site-demo-badge"]').count());

  console.log('2. 管理台 → 站点设置 → 打开演示模式');
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1600);
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(1000);
  const sw = page.getByTestId('site-demo-mode');
  console.log('   开关初始状态(应 false):', await sw.getAttribute('aria-checked'));
  await sw.click(); await page.waitForTimeout(400);
  await page.getByTestId('site-save').click(); await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await page.locator('[data-testid^="toast-"]').allTextContents().catch(() => [])));

  console.log('3. 开启后：示例数据出现');
  await page.getByTestId('admin-back').click(); await page.waitForTimeout(900);
  await page.getByTestId('tab-library').click(); await page.waitForTimeout(1800);
  console.log('   码库示例码数量(应 5):', await libCards());
  console.log('   演示徽章(应 ≥1):', await page.locator('[data-testid="site-demo-badge"]').count());

  console.log('4. 通知中心 / 管理台 / 统计');
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-notification-entry').click(); await page.waitForTimeout(1700);
  console.log('   通知条目(应 ≥2):', await page.locator('[data-testid^="notification-item-"]').count());
  await page.getByTestId('notification-back').click(); await page.waitForTimeout(800);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1700);
  await page.getByTestId('admin-tab-users').click(); await page.waitForTimeout(1000);
  console.log('   用户卡(应 3):', await page.locator('[data-testid^="admin-user-card-"]').count());
  await page.getByTestId('admin-tab-overview').click(); await page.waitForTimeout(1400);
  const stats = await page.evaluate(() => {
    const pick = (id) => {
      const el = document.querySelector('[data-testid="' + id + '"]');
      return el ? el.textContent.replace(/\s+/g, ' ').trim() : 'N/A';
    };
    return { users: pick('ov-users'), invites: pick('ov-invites') };
  });
  console.log('   总用户统计 / 邀请码(应 3 / 5):', JSON.stringify(stats));

  console.log('5. 关掉演示模式：恢复隐藏');
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(1000);
  await page.getByTestId('site-demo-mode').click(); await page.waitForTimeout(400);
  await page.getByTestId('site-save').click(); await page.waitForTimeout(1600);
  await page.getByTestId('admin-back').click(); await page.waitForTimeout(900);
  await page.getByTestId('tab-library').click(); await page.waitForTimeout(1800);
  console.log('   码库示例码数量(应 0):', await libCards());
  console.log('   演示徽章(应 0):', await page.locator('[data-testid="site-demo-badge"]').count());

  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();