import fs from 'fs';
import * as esbuild from 'esbuild';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const start = '!O&&x==="users"?';
const end = '!O&&x==="invites"?';
const i = s.indexOf(start), j = s.indexOf(end, i);
console.log('range len', j - i);
console.log('--- 原区间尾部 200 ---');
console.log(JSON.stringify(s.slice(j-200, j)));
const rep = '!O&&x==="users"?i.jsx(SF.AdminUsersPanel,{users:S,currentId:a.id,onChanged:()=>Ie(!1)}):null,';
const out = s.slice(0, i) + rep + s.slice(j + end.length);
try { await esbuild.transform(out, { loader: 'js', format: 'esm' }); console.log('OK'); }
catch (e) { console.log('FAIL', String(e.message).split('\n').slice(0,3).join(' ')); }

