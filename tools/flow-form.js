const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2400);

  console.log('1. 发布页 · 邀请码形式选择器');
  await page.getByTestId('tab-publish').click(); await page.waitForTimeout(1000);
  console.log('   选择器可见:', await page.getByTestId('publish-form-select').isVisible().catch(() => false));
  console.log('   折叠态当前值:', await page.getByTestId('publish-form-value').textContent().catch(() => ''));
  console.log('   展开前浮层:', await page.getByTestId('publish-form-menu').count());

  console.log('2. 展开浮层');
  await page.getByTestId('publish-form-trigger').click(); await page.waitForTimeout(500);
  console.log('   浮层出现:', await page.getByTestId('publish-form-menu').isVisible().catch(() => false));
  console.log('   选项数量:', await page.locator('[data-testid^="publish-form-option-"]').count());
  console.log('   选项文案:', JSON.stringify(await page.locator('[data-testid^="publish-form-option-"]').allTextContents()));

  console.log('3. 选择「兑换码」后自动收起');
  await page.getByTestId('publish-form-option-redeem').click(); await page.waitForTimeout(500);
  console.log('   当前值:', await page.getByTestId('publish-form-value').textContent().catch(() => ''));
  console.log('   浮层已收起:', (await page.getByTestId('publish-form-menu').count()) === 0);

  console.log('4. 发布一个兑换码');
  await page.getByTestId('publish-code').fill('REDEMPTION2026');
  await page.getByTestId('publish-desc').fill('这是一个兑换码');
  await page.getByTestId('publish-submit').click(); await page.waitForTimeout(2000);
  console.log('   提示:', JSON.stringify(await page.locator('[data-testid^="toast-"]').allTextContents().catch(() => [])));
  const docs = await page.evaluate(async () => {
    const r = await window.lingguang.db.query({ sql: "SELECT scope, id, data FROM app_documents WHERE scope = 'invite_form'", binds: [] });
    return r && r.success ? r.data : null;
  });
  console.log('   invite_form 文档:', JSON.stringify(docs));

  console.log('5. 码库页显示徽章');
  await page.getByTestId('tab-library').click(); await page.waitForTimeout(1600);
  const libBadge = await page.evaluate(() =>
    [...document.querySelectorAll('span')].filter((s) => (s.textContent || '').trim() === '兑换码').length,
  );
  console.log('   「兑换码」徽章数量(应 ≥1):', libBadge);

  console.log('6. 我的发布页显示徽章');
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-mine-entry').click(); await page.waitForTimeout(1600);
  const mineBadge = await page.evaluate(() =>
    [...document.querySelectorAll('span')].filter((s) => (s.textContent || '').trim() === '兑换码').length,
  );
  console.log('   「兑换码」徽章数量(应 ≥1):', mineBadge);

  console.log('7. 管理台活动管理：码管理按钮应已移除');
  await page.getByTestId('mine-back').click(); await page.waitForTimeout(800);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1600);
  await page.getByTestId('admin-tab-activities').click(); await page.waitForTimeout(1000);
  console.log('   码管理按钮数量(应为 0):', await page.locator('[data-testid^="admin-activity-codes-"]').count());
  console.log('   活动卡剩余按钮:', JSON.stringify(await page.locator('[data-testid^="admin-activity-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')).filter((t) => t && t.indexOf('codes') < 0).slice(0, 8))));

  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();