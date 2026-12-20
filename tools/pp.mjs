import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
function show(label, kw, before, after) {
  const i = s.indexOf(kw);
  console.log('=== ' + label + ' @' + i + ' ===');
  if (i < 0) { console.log('(not found)'); return; }
  console.log(s.slice(Math.max(0, i - before), i + after).replace(/\n/g, ' '));
  console.log();
}
show('登录页 pp', 'function pp({onAuthed:a})', 0, 3400);

