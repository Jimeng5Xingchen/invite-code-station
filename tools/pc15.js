const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });

  // ---- 1. 已读态是否写入数据库 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 860 } });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
  await enableDemo(page);
    await page.getByTestId('tab-profile').click();
    await page.waitForTimeout(900);
    await page.getByTestId('profile-notification-entry').click();
    await page.waitForTimeout(1500);
    const first = page.locator('[data-testid^="notification-item-"]').first();
    const id = (await first.getAttribute('data-testid')).replace('notification-item-', '');
    await first.click();
    await page.waitForTimeout(1200);
    const raw = await page.evaluate(async () => {
      const r = await window.lingguang.db.query({ sql: "SELECT scope, id FROM app_documents WHERE scope = 'read_state'", binds: [] });
      const ls = window.localStorage.getItem('invite_station_read_notifications_v1');
      return { db: r.data, ls };
    });
    console.log('已读态 → DB:', JSON.stringify(raw.db), '| localStorage:', raw.ls);
    console.log('  标记的 id:', id);
    await page.close();
  }

  // ---- 2. PC 端布局 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: '/workspace/shots/pc-01-library.png' });
    const nav = await page.locator('[data-testid="tabbar"]').boundingBox();
    console.log('PC 导航栏位置:', JSON.stringify(nav), '(y<60 表示已置顶)');
    const cont = await page.evaluate(() => {
      const el = document.querySelector('.page-safe-top:not(.fixed)');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { left: Math.round(r.left), width: Math.round(r.width), padLeft: cs.paddingLeft, scrollW: document.documentElement.scrollWidth };
    });
    console.log('PC 内容列:', JSON.stringify(cont));

    await page.getByTestId('tab-profile').click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: '/workspace/shots/pc-02-profile.png' });
    await page.getByTestId('profile-notification-entry').click();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: '/workspace/shots/pc-03-notify.png' });
    const grid = await page.evaluate(() => {
      const items = [...document.querySelectorAll('[data-testid^="notification-item-"]')];
      if (!items.length) return null;
      const tops = [...new Set(items.map(el => Math.round(el.getBoundingClientRect().top)))];
      const parent = items[0].parentElement;
      return { count: items.length, rows: tops.length, display: getComputedStyle(parent).display, cols: getComputedStyle(parent).gridTemplateColumns };
    });
    console.log('PC 通知列表:', JSON.stringify(grid));
    await page.getByTestId('notification-back').click();
    await page.waitForTimeout(700);
    await page.getByTestId('profile-admin-entry').click();
    await page.waitForTimeout(1300);
    await page.screenshot({ path: '/workspace/shots/pc-04-admin.png' });
    console.log('PC ERRORS', JSON.stringify(errors.slice(0,5)));
    await page.close();
  }

  await browser.close();
})();

