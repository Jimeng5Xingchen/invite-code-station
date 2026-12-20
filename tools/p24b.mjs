import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const start = '!O&&x==="users"?', end = '!O&&x==="invites"?';
const i = s.indexOf(start), j = s.indexOf(end, i);
const rep = '!O&&x==="users"?i.jsx(SF.AdminUsersPanel,{users:S,currentId:a.id,onChanged:()=>Ie(!1)}):null,';
const out = s.slice(0, i) + rep + s.slice(j + end.length);
const parts = out.split('\n');
const off = parts.slice(0,9).reduce((a,l)=>a+l.length+1,0);
const pos = off + 10319;
console.log(JSON.stringify(out.slice(pos-260, pos+120)));

