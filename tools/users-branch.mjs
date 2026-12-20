import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const start = s.indexOf('!O&&x==="users"?');
const end = s.indexOf('!O&&x==="invites"?', start);
console.log('start', start, 'end', end, 'len', end - start);
console.log('--- 头部 200 ---');
console.log(JSON.stringify(s.slice(start, start + 200)));
console.log('--- 尾部 320 ---');
console.log(JSON.stringify(s.slice(end - 320, end + 40)));

