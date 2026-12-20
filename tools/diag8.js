const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await page.getByTestId('tab-profile').click(); await page.waitForTimeout(800);
  await page.getByTestId('profile-admin-entry').click(); await page.waitForTimeout(1300);
  const info = await page.evaluate(() => {
    const el = document.querySelector('.nf-admin-stats');
    const con = document.querySelector('.nf-admin-console');
    return {
      hasStats: !!el,
      display: el ? getComputedStyle(el).display : null,
      cls: el ? el.className : null,
      consoleTop: con ? Math.round(con.getBoundingClientRect().top) : null,
      consolePad: con ? getComputedStyle(con).paddingTop : null,
      sheets: [...document.styleSheets].map(s => (s.href||'').split('/').pop()).join(','),
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();

