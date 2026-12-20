const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const info = await page.evaluate(() => {
    const cont = document.getElementById('container');
    const chain = [];
    let el = cont;
    while (el && el !== document.documentElement) {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      chain.push({
        tag: el.tagName, id: el.id || '',
        cls: (el.className||'').toString().slice(0,40),
        top: Math.round(r.top), h: Math.round(r.height),
        pos: cs.position, pt: cs.paddingTop, mt: cs.marginTop,
        display: cs.display,
      });
      el = el.parentElement;
    }
    const body = document.body;
    const bcs = getComputedStyle(body);
    return { chain, body: { pt: bcs.paddingTop, mt: bcs.marginTop, display: bcs.display }, bodyTop: Math.round(body.getBoundingClientRect().top) };
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();

