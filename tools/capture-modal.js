const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2600);
  await enableDemo(page);
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(900);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1600);

  await page.getByTestId('admin-tab-categories').click(); await page.waitForTimeout(900);
  await page.getByTestId('admin-category-create').click(); await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/83-管理台-新建分类-居中弹窗.png' });
  console.log('  83-管理台-新建分类-居中弹窗');
  await page.getByTestId('admin-category-modal-cancel').click(); await page.waitForTimeout(500);

  await page.getByTestId('admin-tab-activities').click(); await page.waitForTimeout(900);
  await page.getByTestId('admin-activity-create').click(); await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/84-管理台-新建活动项目源-居中弹窗.png' });
  console.log('  84-管理台-新建活动项目源-居中弹窗');
  await page.getByTestId('admin-activity-modal-cancel').click(); await page.waitForTimeout(500);

  await page.getByTestId('admin-tab-notifications').click(); await page.waitForTimeout(900);
  await page.getByTestId('admin-notification-create').click(); await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/85-管理台-发布通知-居中弹窗.png' });
  console.log('  85-管理台-发布通知-居中弹窗');
  await page.getByTestId('admin-notification-modal-cancel').click(); await page.waitForTimeout(500);

  await page.getByTestId('admin-tab-categories').click(); await page.waitForTimeout(900);
  await page.locator('[data-testid^="admin-category-delete-"]').first().click(); await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/86-管理台-删除确认-居中弹窗.png' });
  console.log('  86-管理台-删除确认-居中弹窗');

  await browser.close();
})();