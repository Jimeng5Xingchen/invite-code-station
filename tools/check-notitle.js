const { chromium } = require('/usr/local/lib/node_modules/playwright');
const OUT = '/workspace/docs/screenshots';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2600);

  // 插入一条「无项目名」的邀请码
  const ins = await page.evaluate(async () => {
    const now = Date.now();
    return await window.lingguang.db.execute({
      sql: 'INSERT OR REPLACE INTO invites (id,project_name,code,code_type,max_uses,description,category_id,publisher_id,publisher_name,copy_count,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      binds: ['i-noname', '', 'NONAME123', 'code', 0, '没有项目名的邀请码', '', 'u-lin', '林林', 0, now, 0]
    });
  });
  console.log('插入结果', JSON.stringify(ins));

  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2600);

  const check = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('[class*="border-dashed"]')];
    const target = cards.find(c => (c.textContent || '').includes('NONAME123'));
    if (!target) return { found: false };
    const p = target.querySelector('p');
    const titleP = [...target.querySelectorAll('p')].filter(x => (x.className || '').includes('text-[15px]'));
    return {
      found: true,
      cardText: target.textContent.trim().slice(0, 80),
      titleCount: titleP.length,
      titleTexts: titleP.map(x => x.textContent),
      firstP: p ? p.textContent : null,
      firstPClass: p ? p.className : null
    };
  });
  console.log('CHECK ' + JSON.stringify(check, null, 2));

  const box = await page.locator('[class*="border-dashed"]').filter({ hasText: 'NONAME123' }).first();
  await box.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/69-码库卡片-无项目名不显示大标题.png' });
  console.log('  49-码库卡片-无项目名不显示大标题');

  // 清理：删掉这条测试数据
  const del = await page.evaluate(async () => await window.lingguang.db.execute({ sql: 'DELETE FROM invites WHERE id = ?', binds: ['i-noname'] }));
  console.log('清理', JSON.stringify(del));
  await browser.close();
})();