const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const info = await page.evaluate(() => {
    const bar = document.querySelector('[data-testid="tabbar"]');
    const root = document.querySelector('.page-safe-top:not(.fixed)');
    const cs = root ? getComputedStyle(root) : null;
    const kids = root ? [...root.children].map((el) => ({
      cls: (el.className||'').toString().slice(0,46),
      display: getComputedStyle(el).display,
      top: Math.round(el.getBoundingClientRect().top),
      h: Math.round(el.getBoundingClientRect().height),
    })) : [];
    return {
      barBottom: bar ? Math.round(bar.getBoundingClientRect().bottom) : null,
      rootTop: root ? Math.round(root.getBoundingClientRect().top) : null,
      padTop: cs ? cs.paddingTop : null,
      gap: cs ? cs.rowGap : null,
      kids,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();

