const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2400);

  console.log('1. 我的页面入口');
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1000);
  console.log('   关于本站入口:', await page.getByTestId('profile-about-entry').isVisible().catch(() => false));
  for (const id of ['profile-privacy-entry', 'profile-usage-entry', 'profile-terms-entry']) {
    console.log('  ', id, '(应不存在) 数量:', await page.locator('[data-testid="' + id + '"]').count());
  }

  console.log('2. 关于页');
  await page.getByTestId('profile-about-entry').click(); await page.waitForTimeout(900);
  console.log('   页面可见:', await page.getByTestId('legal-page-about').isVisible().catch(() => false));
  console.log('   站点介绍:', (await page.getByTestId('legal-about-intro').textContent().catch(() => '')).slice(0, 30));
  console.log('   协议跳转按钮:', await page.locator('[data-testid^="legal-go-"]').count());

  console.log('3. 隐私协议正文');
  await page.getByTestId('legal-go-privacy').click(); await page.waitForTimeout(700);
  console.log('   页面可见:', await page.getByTestId('legal-page-privacy').isVisible().catch(() => false));
  console.log('   正文首行:', (await page.getByTestId('legal-content-privacy').textContent().catch(() => '')).slice(0, 24));
  console.log('   更新时间:', await page.getByTestId('legal-updated-privacy').textContent().catch(() => '(无)'));
  await page.getByTestId('legal-back').click(); await page.waitForTimeout(600);
  console.log('   返回后关闭:', !(await page.getByTestId('legal-page-privacy').isVisible().catch(() => false)));

  console.log('4. 管理台 → 站点设置');
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1500);
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(1000);
  console.log('   介绍配图控件(应为 0):', await page.locator('[data-testid="site-intro-image"]').count());
  console.log('   关于页开关:', await page.getByTestId('site-about-enabled').count());
  console.log('   协议正文控件:', await page.locator('[data-testid^="site-agreement-"][data-testid$="-content"]').count());

  console.log('5. 修改隐私协议并保存');
  await page.getByTestId('site-agreement-privacy-content').fill('第一、这是改过的隐私协议正文\n第二、修改协议后应立即生效');
  await page.getByTestId('site-agreement-privacy-version').fill('2.0');
  await page.getByTestId('site-about-content').fill('这是关于页的补充说明。');
  await page.getByTestId('site-save').click(); await page.waitForTimeout(1600);
  console.log('   提示:', JSON.stringify(await page.locator('[data-testid^="toast-"]').allTextContents().catch(() => [])));

  console.log('6. 回到我的页面验证生效');
  await page.getByTestId('admin-back').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-about-entry').click(); await page.waitForTimeout(900);
  await page.getByTestId('legal-go-privacy').click(); await page.waitForTimeout(900);
  console.log('   新正文:', (await page.getByTestId('legal-content-privacy').textContent().catch(() => '')).slice(0, 40));
  console.log('   版本标签:', await page.locator('[data-testid="legal-page-privacy"] .nf-tag').textContent().catch(() => ''));
  console.log('   更新时间:', await page.getByTestId('legal-updated-privacy').textContent().catch(() => '(无)'));
  await page.getByTestId('legal-back').click(); await page.waitForTimeout(500);

  console.log('7. 关闭关于页开关');
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1400);
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(900);
  await page.getByTestId('site-about-enabled').click(); await page.waitForTimeout(400);
  await page.getByTestId('site-save').click(); await page.waitForTimeout(1500);
  await page.getByTestId('admin-back').click(); await page.waitForTimeout(900);
  console.log('   关于入口(应为 0):', await page.locator('[data-testid="profile-about-entry"]').count());
  console.log('   协议入口仍在「我的」(应恒为 0):', await page.locator('[data-testid="profile-privacy-entry"]').count());

  console.log('8. 恢复开关');
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1400);
  await page.getByTestId('admin-tab-site').click(); await page.waitForTimeout(900);
  await page.getByTestId('site-about-enabled').click(); await page.waitForTimeout(400);
  await page.getByTestId('site-save').click(); await page.waitForTimeout(1500);
  await page.getByTestId('admin-back').click(); await page.waitForTimeout(800);
  console.log('   关于入口(应恢复为 1):', await page.locator('[data-testid="profile-about-entry"]').count());

  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();