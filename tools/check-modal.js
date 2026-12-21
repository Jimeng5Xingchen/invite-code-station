const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2600);
  await enableDemo(page);

  const check = async (label) => {
    const geo = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="modal-root"]');
      if (!root) return null;
      const panel = root.querySelector('.relative');
      const r = panel.getBoundingClientRect();
      return {
        align: getComputedStyle(root).alignItems,
        top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left),
        right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width),
        vh: window.innerHeight, vw: window.innerWidth,
        radius: getComputedStyle(panel).borderTopLeftRadius,
      };
    });
    if (!geo) { console.log('  ', label, '→ 未找到弹窗'); return; }
    const gapTop = geo.top;
    const gapBottom = geo.vh - geo.bottom;
    const centered = Math.abs(gapTop - gapBottom) <= 2;
    console.log('  ', label, JSON.stringify(geo),
      '| 垂直居中:', centered, '| 底部不贴边:', gapBottom > 8, '| 左右留白:', geo.left >= 8);
  };

  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1600);

  console.log('1. 分类管理 · 新建分类');
  await page.getByTestId('admin-tab-categories').click(); await page.waitForTimeout(900);
  await page.getByTestId('admin-category-create').click(); await page.waitForTimeout(700);
  await check('新建分类');
  await page.getByTestId('admin-category-modal-cancel').click(); await page.waitForTimeout(500);

  console.log('2. 分类管理 · 编辑分类');
  await page.locator('[data-testid^="admin-category-edit-"]').first().click(); await page.waitForTimeout(700);
  await check('编辑分类');
  await page.getByTestId('admin-category-modal-cancel').click(); await page.waitForTimeout(500);

  console.log('3. 活动管理 · 新建活动项目源');
  await page.getByTestId('admin-tab-activities').click(); await page.waitForTimeout(900);
  await page.getByTestId('admin-activity-create').click(); await page.waitForTimeout(700);
  await check('新建活动项目源');
  await page.getByTestId('admin-activity-modal-cancel').click(); await page.waitForTimeout(500);

  console.log('4. 通知管理 · 发布通知');
  await page.getByTestId('admin-tab-notifications').click(); await page.waitForTimeout(900);
  await page.getByTestId('admin-notification-create').click(); await page.waitForTimeout(700);
  await check('发布通知');
  await page.getByTestId('admin-notification-modal-cancel').click(); await page.waitForTimeout(500);

  console.log('5. 删除确认（Confirm）');
  await page.getByTestId('admin-tab-categories').click(); await page.waitForTimeout(900);
  await page.locator('[data-testid^="admin-category-delete-"]').first().click(); await page.waitForTimeout(700);
  await check('删除确认');
  await page.locator('[data-testid^="confirm-admin-category-cancel"]').click().catch(() => {});
  await page.waitForTimeout(500);

  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})();