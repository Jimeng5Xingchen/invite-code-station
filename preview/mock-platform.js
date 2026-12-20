/* ==========================================================================
 * 本地预览替身：用 sql.js 提供的真实 SQLite 顶替平台 lingguang.db
 * 对应 v15 表结构（含 notifications / activity_code_list）。
 * 仅用于本地预览与自测，不属于交付应用本身。
 * ========================================================================== */
(function () {
  var now = Date.now();
  var SEED_USERS = [
    { id: 'u-admin', username: 'admin', nickname: '站点管理员', gender: 'unset', bio: '第一个注册账号', created_at: now - 86400000 * 9 },
    { id: 'u-lin', username: 'linlin', nickname: '林林', gender: 'female', bio: '爱分享好物', created_at: now - 86400000 * 4 },
    { id: 'u-qi', username: 'qiqi', nickname: '七七', gender: 'male', bio: '', created_at: now - 86400000 * 2 }
  ];
  var SEED_CATEGORIES = [
    { id: 'c-1', name: 'Token 福利', created_at: now - 86400000 * 8 },
    { id: 'c-2', name: '购物券', created_at: now - 86400000 * 7 }
  ];
  var SEED_INVITES = [
    { id: 'i-1', project_name: '蚂蚁数科 Token 免费额度', code: 'TSPRUTHT8XK2', code_type: 'code', max_uses: 0, description: '官方入口领取，新用户可领额度', category_id: 'c-1', publisher_id: 'u-lin', publisher_name: '林林', copy_count: 12, created_at: now - 3600000 * 30, expires_at: 0 },
    { id: 'i-2', project_name: '超市满 100 减 20 券', code: 'SHOP20OFF88', code_type: 'code', max_uses: 50, description: '本周限用', category_id: 'c-2', publisher_id: 'u-lin', publisher_name: '林林', copy_count: 5, created_at: now - 3600000 * 20, expires_at: now + 3600000 * 5 },
    { id: 'i-3', project_name: '视频会员月卡', code: 'VIPMONTH3', code_type: 'code', max_uses: 0, description: '即将到期的体验券', category_id: '', publisher_id: 'u-lin', publisher_name: '林林', copy_count: 2, created_at: now - 3600000 * 10, expires_at: now + 3600000 * 2 },
    { id: 'i-4', project_name: '已过期的兑换码', code: 'OLDEXPIRED1', code_type: 'code', max_uses: 0, description: '', category_id: '', publisher_id: 'u-lin', publisher_name: '林林', copy_count: 0, created_at: now - 86400000 * 3, expires_at: now - 3600000 * 4 },
    { id: 'i-5', project_name: '活动入口链接', code: 'https://example.com/activity?utm=1', code_type: 'link', max_uses: 0, description: '链接型邀请码', category_id: '', publisher_id: 'u-lin', publisher_name: '林林', copy_count: 3, created_at: now - 3600000 * 6, expires_at: 0 }
  ];
  var SEED_ACTIVITY = [
    { id: 'a-1', name: '蚂蚁数科 Token 免费额度', official_url: 'https://example.com/token', claim_code: 'TSPRUTHT', description: '官方入口领取', enabled: 1, created_at: now - 86400000 * 5 }
  ];
  var SEED_ACTIVITY_CODES = [
    { id: 'ac-1', activity_id: 'a-1', code: 'TSPRUTHT', code_kind: 'invite', enabled: 1, created_at: now - 86400000 * 5 },
    { id: 'ac-2', activity_id: 'a-1', code: 'REDEEM88', code_kind: 'redeem', enabled: 1, created_at: now - 86400000 * 4 }
  ];
  var SEED_NOTICES = [
    { id: 'nt-1', title: '本周活动规则调整', content: '自本周起，Token 额度活动需在活动页领取，规则以官方页面为准。', type: 'announcement', enabled: 1, created_at: now - 3600000 * 6 },
    { id: 'nt-2', title: '系统例行维护', content: '今晚 23:00 进行例行维护，预计 10 分钟内恢复。', type: 'status', enabled: 1, created_at: now - 3600000 * 3 }
  ];

  var SCHEMA = [
    'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT, password TEXT, nickname TEXT, avatar TEXT, gender TEXT, bio TEXT, created_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS invites (id TEXT PRIMARY KEY, project_name TEXT, code TEXT, code_type TEXT, max_uses INTEGER, description TEXT, category_id TEXT, publisher_id TEXT, publisher_name TEXT, copy_count INTEGER, created_at INTEGER, expires_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT, created_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS activity_projects (id TEXT PRIMARY KEY, name TEXT, official_url TEXT, claim_code TEXT, description TEXT, enabled INTEGER, created_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS activity_code_list (id TEXT PRIMARY KEY, activity_id TEXT, code TEXT, code_kind TEXT, enabled INTEGER, created_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, title TEXT, content TEXT, type TEXT, enabled INTEGER, created_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS app_documents (scope TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (scope, id))'
  ];

  function insertMany(db, table, columns, rows) {
    var stmt = db.prepare(
      'INSERT OR REPLACE INTO ' + table + ' (' + columns.join(',') + ') VALUES (' + columns.map(function () { return '?'; }).join(',') + ')'
    );
    rows.forEach(function (row) { stmt.run(columns.map(function (c) { return row[c]; })); });
    stmt.free();
  }

  var DB_KEY = 'preview_db_v1';

  function hashPassword(pwd) {
    try {
      var enc = new TextEncoder().encode('invite_station::' + pwd);
      return crypto.subtle.digest('SHA-256', enc).then(function (buf) {
        return Array.from(new Uint8Array(buf))
          .map(function (b) { return b.toString(16).padStart(2, '0'); })
          .join('');
      });
    } catch (e) { return Promise.resolve(pwd); }
  }

  function persist(db) {
    try {
      var bin = db.export();
      var s = '';
      for (var i = 0; i < bin.length; i++) s += String.fromCharCode(bin[i]);
      localStorage.setItem(DB_KEY, btoa(s));
    } catch (e) {}
  }

  var dbReady = (async function () {
    var SQL = await window.initSqlJs({ locateFile: function (f) { return './vendor/' + f; } });
    var db = null;
    try {
      var saved = localStorage.getItem(DB_KEY);
      if (saved) {
        var bin = atob(saved);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        db = new SQL.Database(bytes);
      }
    } catch (e) { db = null; }
    var fresh = !db;
    if (!db) db = new SQL.Database();
    SCHEMA.forEach(function (sql) { db.run(sql); });
    if (fresh) {
      var pwdHash = await hashPassword('preview');
      insertMany(db, 'users', ['id', 'username', 'password', 'nickname', 'avatar', 'gender', 'bio', 'created_at'],
        SEED_USERS.map(function (u) { return Object.assign({}, u, { password: pwdHash, avatar: '' }); }));
    }
    if (fresh) insertMany(db, 'categories', ['id', 'name', 'created_at'], SEED_CATEGORIES);
    if (fresh) insertMany(db, 'invites', ['id', 'project_name', 'code', 'code_type', 'max_uses', 'description', 'category_id', 'publisher_id', 'publisher_name', 'copy_count', 'created_at', 'expires_at'], SEED_INVITES);
    if (fresh) insertMany(db, 'activity_projects', ['id', 'name', 'official_url', 'claim_code', 'description', 'enabled', 'created_at'], SEED_ACTIVITY);
    if (fresh) insertMany(db, 'activity_code_list', ['id', 'activity_id', 'code', 'code_kind', 'enabled', 'created_at'], SEED_ACTIVITY_CODES);
    if (fresh) insertMany(db, 'notifications', ['id', 'title', 'content', 'type', 'enabled', 'created_at'], SEED_NOTICES);
    if (fresh) insertMany(db, 'app_documents', ['scope', 'id', 'data', 'updated_at'], [
      { scope: 'settings', id: 'site', data: JSON.stringify({
          siteName: '邀请码分享站',
          siteLogo: '',
          siteIntro: '发布你手中的邀请码，也让别人分享给你。',
          siteIntroImage: '',
          showSiteBar: true,
          showIntroOnLogin: true,
          initialized: true,
          updatedAt: now
        }), updated_at: now }
    ]);
    persist(db);
    return db;
  })();

  function patch(ling) {
    ling.db = {
      query: async function (req) {
        var db = await dbReady;
        try {
          var stmt = db.prepare(req.sql);
          stmt.bind(req.binds || []);
          var rows = [];
          while (stmt.step()) rows.push(stmt.getAsObject());
          stmt.free();
          return { success: true, data: rows };
        } catch (e) {
          return { success: false, data: [], message: String((e && e.message) || e) };
        }
      },
      execute: async function (req) {
        var db = await dbReady;
        try {
          db.run(req.sql, req.binds || []);
          persist(db);
          return { success: true, data: { rowsAffected: db.getRowsModified() } };
        } catch (e) {
          return { success: false, data: { rowsAffected: 0 }, message: String((e && e.message) || e) };
        }
      },
      role: async function () { return { role: 'MANAGER' }; }
    };

    var mem = {};
    ling.storage = {
      setItem: async function (k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} return true; },
      getItem: async function (k) { if (k in mem) return mem[k]; try { return localStorage.getItem(k); } catch (e) { return null; } },
      removeItem: async function (k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} return true; },
      clear: async function () { mem = {}; try { localStorage.clear(); } catch (e) {} return true; }
    };

    ling.service = {
      request: async function () {
        return { status: 503, headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code: 'PREVIEW_NO_BACKEND', message: '预览环境未部署后端服务' }) };
      },
      fetch: async function () {
        return new Response(JSON.stringify({ ok: false, message: '预览环境未部署后端服务' }),
          { status: 503, headers: { 'content-type': 'application/json' } });
      }
    };

    ling.chooseImage = async function () {
      return { tempFiles: [{ path: '/tmp/mock-image.png', size: 10240 }] };
    };
    ling.uploadImage = async function () {
      return { url: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><rect width='120' height='120' fill='#065F46'/><text x='60' y='74' font-size='54' fill='white' text-anchor='middle' font-family='sans-serif'>L</text></svg>") };
    };
    ling.app = { share: async function () { return { success: true }; } };
    ling.alert = async function () { return true; };
  }

  var SEEDED_KEY = 'preview_seeded_v1';

  function boot() {
    if (!window.lingguang) { setTimeout(boot, 20); return; }
    patch(window.lingguang);
    var seeded = false;
    try { seeded = !!localStorage.getItem(SEEDED_KEY); } catch (e) {}
    if (!seeded) {
      try {
        localStorage.setItem('invite_station_session_v1', JSON.stringify({
          id: 'u-lin', username: 'linlin', nickname: '林林', avatar: '',
          gender: 'female', bio: '爱分享好物', created_at: Date.now() - 86400000 * 4
        }));
        localStorage.setItem(SEEDED_KEY, '1');
      } catch (e) {}
    }
    window.currentRole = 'MANAGER';
    window.currentRoleReady = Promise.resolve('MANAGER');
    window.__PREVIEW_READY__ = dbReady.then(function () { return true; });
    window.__PREVIEW_RESET_DB__ = function () {
      try { localStorage.removeItem(DB_KEY); localStorage.removeItem(SEEDED_KEY); } catch (e) {}
    };
  }

  boot();
})();

