import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const start = '!O&&x==="users"?', end = '!O&&x==="invites"?';
const i = s.indexOf(start), j = s.indexOf(end, i);
const seg = s.slice(i, j);
console.log('LEN', seg.length);
console.log('--- HEAD 500 ---');
console.log(seg.slice(0, 500));
console.log();
console.log('--- TAIL 500 ---');
console.log(seg.slice(-500));

