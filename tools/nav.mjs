import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const i = s.indexOf('i.jsx("nav",{className:"tabbar-safe-bottom');
console.log('nav idx', i);
console.log(JSON.stringify(s.slice(i, i + 900)));
console.log();
const j = s.indexOf(',q.key))})})', i);
console.log('end idx', j, JSON.stringify(s.slice(j, j + 60)));

