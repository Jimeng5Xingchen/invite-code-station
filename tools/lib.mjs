import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const a = 'i.jsxs("div",{className:"mb-4 flex gap-2",children:[';
console.log('search row anchor hits:', s.split(a).length - 1);
const b = '},[L,b]);const le=()=>{T()},';
console.log('mp effect anchor hits:', s.split(b).length - 1);
const c = 'const[y,k]=j.useState("")';
console.log('keyword state hits:', s.split(c).length - 1);
const i = s.indexOf(b);
console.log(JSON.stringify(s.slice(i-60, i+120)));

