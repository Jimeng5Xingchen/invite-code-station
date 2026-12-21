/**
 * 测试与截图脚本的公共步骤：打开演示模式。
 *
 * 演示模式默认关闭（内置示例数据隐藏），跑依赖示例数据的用例前先打开，
 * 否则码库 / 通知 / 用户列表都是空的。
 */
async function enableDemo(page) {
  await page.evaluate(async () => {
    const r = await window.lingguang.db.query({
      sql: "SELECT data FROM app_documents WHERE scope = 'settings' AND id = 'site'",
      binds: [],
    });
    let cur = {};
    try {
      const row = r && r.success && r.data && r.data[0];
      if (row && row.data) cur = JSON.parse(row.data);
    } catch (e) {
      /* 没有就当空对象 */
    }
    cur.demoMode = true;
    await window.lingguang.db.execute({
      sql: 'INSERT OR REPLACE INTO app_documents (scope, id, data, updated_at) VALUES (?, ?, ?, ?)',
      binds: ['settings', 'site', JSON.stringify(cur), Date.now()],
    });
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2400);
}

module.exports = { enableDemo };
