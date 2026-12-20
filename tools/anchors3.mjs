import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const a = 'i.jsx(ee,{variant:"secondary",onClick:()=>void Ie(!1),disabled:ll,testId:"admin-refresh",children:re?"刷新中…":"刷新"})';
console.log('refresh btn anchor:', s.split(a).length - 1);
const i = s.indexOf(a);
console.log(JSON.stringify(s.slice(i-200, i+120)));

