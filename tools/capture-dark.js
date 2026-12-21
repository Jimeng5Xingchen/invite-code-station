const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

const probe = () => {
  const t = [...document.querySelectorAll('p')].filter(p => (p.className || '').includes('text-[15px]'));
  const unread = document.querySelector('[class*="border-emerald-200/70"]');
  const copyBox = document.querySelector('[class*="border-emerald-700/40"]');
  const pages = [...document.querySelectorAll('div.page-safe-top')].map(d => ({
    cls: (d.className || '').slice(0, 60),
    bg: getComputedStyle(d).backgroundColor
  }));
  return {
    dark: document.documentElement.classList.contains('dark'),
    htmlBg: getComputedStyle(document.documentElement).backgroundColor,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    overlayBgs: pages,
    unreadBg: unread ? getComputedStyle(unread).backgroundColor : null,
    copyBoxBg: copyBox ? getComputedStyle(copyBox).backgroundColor : null,
    refreshBtn: !!document.querySelector('[data-testid="notification-refresh"]'),
    adminRefreshBtn: !!document.querySelector('[data-testid="admin-refresh"]'),
    bigTitles: t.map(x => x.textContent)
  };
};

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const report = {};

  // 移动端
  {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('invite-theme-mode', 'dark'); } catch (e) {} });
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2600);
    report.library = await page.evaluate(probe);
    await page.screenshot({ path: OUT + '/60-深色模式-码库页.png' });

    await page.getByTestId('tab-activity').click(); await page.waitForTimeout(1200);
    report.activity = await page.evaluate(probe);
    await page.screenshot({ path: OUT + '/61-深色模式-活动页.png' });

    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1000);
    await page.screenshot({ path: OUT + '/62-深色模式-我的页.png' });

    await page.getByTestId('profile-notification-entry').click(); await page.waitForTimeout(1800);
    report.notification = await page.evaluate(probe);
    await page.screenshot({ path: OUT + '/63-深色模式-通知中心.png' });

    await page.getByTestId('notification-back').click(); await page.waitForTimeout(900);
    await page.getByTestId('profile-settings-entry').click(); await page.waitForTimeout(1600);
    report.settings = await page.evaluate(probe);
    await page.screenshot({ path: OUT + '/64-深色模式-用户设置.png' });

    await page.getByTestId('settings-back').click(); await page.waitForTimeout(900);
    await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1600);
    report.admin = await page.evaluate(probe);
    await page.screenshot({ path: OUT + '/65-深色模式-管理台.png' });
    await page.close();
  }

  // PC
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('invite-theme-mode', 'dark'); } catch (e) {} });
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2600);
    await page.screenshot({ path: OUT + '/66-PC-深色模式-码库页.png' });
    await page.getByTestId('tab-profile').click(); await page.waitForTimeout(1000);
    await page.getByTestId('profile-notification-entry').click(); await page.waitForTimeout(1800);
    report.pcNotification = await page.evaluate(probe);
    await page.screenshot({ path: OUT + '/67-PC-深色模式-通知中心.png' });
    await page.close();
  }

  console.log('REPORT ' + JSON.stringify(report, null, 2));
  await browser.close();
})();