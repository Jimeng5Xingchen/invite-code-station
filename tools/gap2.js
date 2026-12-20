const { chromium } = require('/usr/local/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const info = await page.evaluate(() => {
    const cont = document.getElementById('container');
    const walk = (el, depth) => {
      const out = [];
      for (const c of el.children) {
        const r = c.getBoundingClientRect();
        const cs = getComputedStyle(c);
        out.push({
          d: depth, tag: c.tagName, id: c.id || '',
          cls: (c.className||'').toString().slice(0,50),
          top: Math.round(r.top), h: Math.round(r.height),
          pos: cs.position, mt: cs.marginTop, pt: cs.paddingTop,
        });
        if (depth < 2) out.push(...walk(c, depth + 1));
      }
      return out;
    };
    return { container: cont ? walk(cont, 0) : null };
  });
  console.log(JSON.stringify(info, null, 1).slice(0, 3000));
  await browser.close();
})();

