import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const start = '!O&&x==="users"?', end = '!O&&x==="invites"?';
const i = s.indexOf(start), j = s.indexOf(end, i);
const out = s.slice(0, i) + 'null,' + s.slice(j + end.length);
console.log('--- splice 前 260 ---');
console.log(JSON.stringify(out.slice(i-260, i)));
console.log('--- splice 后 200 ---');
console.log(JSON.stringify(out.slice(i, i+200)));

