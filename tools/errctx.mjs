import fs from 'fs';
const s = fs.readFileSync('/workspace/dist/assets/app.js','utf8');
const parts = s.split('\n');
const off = parts.slice(0,9).reduce((a,l)=>a+l.length+1, 0);
const pos = off + 10089;
console.log(JSON.stringify(s.slice(pos-200, pos+200)));

