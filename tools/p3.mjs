import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const key = 'bg-indigo-50 text-indigo-700';
const i = s.indexOf(key);
console.log('idx', i);
console.log(JSON.stringify(s.slice(i - 260, i + 60)));

