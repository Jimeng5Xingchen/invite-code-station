import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const i = s.indexOf('DELETE FROM users WHERE id = ?');
console.log('delete user sql @', i);
const head = s.slice(Math.max(0, i - 700), i);
const m = [...head.matchAll(/(?:async )?function ([A-Za-z_$][\w$]*)\(/g)].pop();
console.log('fn =', m ? m[1] : '?');
console.log(JSON.stringify(s.slice(Math.max(0, i - 620), i + 220)));

