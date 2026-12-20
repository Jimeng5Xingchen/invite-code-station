const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  for (const vp of [{w:1440,h:900,n:'pc'},{w:420,h:860,n:'mobile'}]) {
    const page = await (await browser.newContext({ viewport: { width: vp.w, height: vp.h } })).newPage();
    await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(2000);
    const v = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const cont = document.getElementById('container');
      const page_ = document.querySelector('.page-safe-top:not(.fixed)');
      const cs = getComputedStyle(page_);
      const bar = document.querySelector('[data-testid="tabbar"]');
      return {
        safeVar: root.getPropertyValue('--flash-app-safe-area-inset-top').trim(),
        contPadTop: getComputedStyle(cont).paddingTop,
        pagePadTop: cs.paddingTop,
        barTop: bar ? Math.round(bar.getBoundingClientRect().top) : null,
        barBottom: bar ? Math.round(bar.getBoundingClientRect().bottom) : null,
        firstContentTop: page_ ? Math.round(page_.firstElementChild.getBoundingClientRect().top) : null,
      };
    });
    console.log(vp.n, JSON.stringify(v));
    await page.close();
  }
  await browser.close();
})();

