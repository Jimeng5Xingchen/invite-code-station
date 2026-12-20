import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
function show(label, kw, before, after) {
  const i = s.indexOf(kw);
  console.log('=== ' + label + ' @' + i + ' ===');
  if (i < 0) { console.log('(not found)'); return; }
  console.log(s.slice(Math.max(0, i - before), i + after).replace(/\n/g, ' '));
  console.log();
}
show('密码哈希 + 登录', 'async function Mf(', 700, 900);
show('注册', 'async function Of(', 200, 700);
show('上传图片', 'uploadImage', 300, 300);

