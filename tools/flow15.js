const { enableDemo } = require('./demo-helper');
const { chromium } = require('/usr/local/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  const shot = async (n) => { await page.screenshot({ path: '/workspace/shots/v15-' + n + '.png' }); console.log('  [shot]', n); };
  const ensure = async (id, want) => {
    const el = page.getByTestId(id);
    const cur = (await el.getAttribute('aria-checked')) === 'true';
    if (cur !== want) { await el.click(); await page.waitForTimeout(400); }
    return cur;
  };

  await page.goto('http://127.0.0.1:8080/preview/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  await enableDemo(page);

  console.log('A. 我的 → 通知中心');
  await page.getByTestId('tab-profile').click();
  await page.waitForTimeout(900);
  await shot('01-profile');
  const badge = await page.locator('[data-testid="profile-notification-entry"]').innerText();
  console.log('  入口文案:', JSON.stringify(badge));
  await page.getByTestId('profile-notification-entry').click();
  await page.waitForTimeout(1500);
  await shot('02-notify-center');
  const items = await page.locator('[data-testid^="notification-item-"]').allTextContents();
  console.log('  通知条数:', items.length);
  items.forEach(t => console.log('    -', t.replace(/\s+/g, ' ').slice(0, 60)));
  const hasSub = await page.getByTestId('mail-subscription-card').isVisible();
  console.log('  邮件订阅卡片可见:', hasSub);

  console.log('B. 设置接收邮箱');
  await page.getByTestId('mail-sub-email').fill('linlin@example.com');
  await page.getByTestId('mail-sub-email-save').click();
  await page.waitForTimeout(900);
  await ensure('mail-sub-enabled', true);
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-testid="mail-subscription-card"]').scrollIntoView({block:'center'}));
  await page.waitForTimeout(400);
  await shot('03-mail-subscription');

  console.log('C. 管理台 → 邮件与规则');
  await page.getByTestId('notification-back').click();
  await page.waitForTimeout(700);
  await page.getByTestId('profile-admin-entry').click();
  await page.waitForTimeout(1200);
  await shot('04-admin');
  const tabs = await page.locator('[data-testid^="admin-tab-"]').allTextContents();
  console.log('  管理台标签:', JSON.stringify(tabs.filter(t=>!t.includes('用户管理码库'))));
  await page.getByTestId('admin-tab-mail').click();
  await page.waitForTimeout(1000);
  await shot('05-mail-panel');
  await ensure('mail-enabled', true);
  await page.getByTestId('mail-host').fill('smtp.example.com');
  await page.getByTestId('mail-username').fill('no-reply@example.com');
  await page.getByTestId('mail-password').fill('secret-token');
  await page.getByTestId('mail-from-address').fill('no-reply@example.com');
  await page.getByTestId('mail-save').click();
  await page.waitForTimeout(1100);
  await shot('06-mail-saved');

  console.log('D. 通知规则');
  await page.getByTestId('admin-mail-rule').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await shot('07-rules');

  console.log('E. 发布通知 → 触发邮件入队');
  await page.getByTestId('admin-tab-notifications').click();
  await page.waitForTimeout(900);
  await page.getByTestId('admin-notification-create').click();
  await page.waitForTimeout(600);
  await page.getByTestId('admin-notification-modal-title').fill('新功能上线通知');
  await page.getByTestId('admin-notification-modal-content').fill('批量粘贴与链接型邀请码已上线，欢迎体验。');
  await page.getByTestId('admin-notification-modal-save').click();
  await page.waitForTimeout(1600);
  await shot('08-notice-published');

  console.log('F. 发信记录');
  await page.getByTestId('admin-tab-mail').click();
  await page.waitForTimeout(800);
  await page.getByTestId('admin-mail-log').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  await shot('09-mail-logs');
  const logText = await page.getByTestId('admin-mail-panel').innerText();
  console.log('  记录:', JSON.stringify(logText.slice(0, 260)));

  const state = await page.evaluate(async () => {
    const mod = await import('/dist/assets/notify.js');
    const logs = await mod.listEmailLogs();
    const prefs = await mod.listUserPrefs();
    const raw = await window.lingguang.db.query({ sql: 'SELECT scope, id FROM app_documents', binds: [] });
    return { logCount: logs.length, logs: logs.map(l => ({to:l.recipient,status:l.status,subject:l.subject})), pref: prefs.map(p=>({id:p.id,email:p.email,on:p.emailEnabled})), docScopes: raw.data.map(d=>d.scope+':'+d.id) };
  });
  console.log('  STATE', JSON.stringify(state));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
  await browser.close();
})();

