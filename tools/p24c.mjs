import fs from 'fs';
import * as esbuild from 'esbuild';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const start = '!O&&x==="users"?', end = '!O&&x==="invites"?';
const i = s.indexOf(start), j = s.indexOf(end, i);
const mk = (rep) => s.slice(0, i) + rep + s.slice(j + end.length);
for (const [name, rep] of [
  ['null', 'null,'],
  ['simple', '!O&&x==="users"?i.jsx(\"div\",{}):null,'],
  ['mine', '!O&&x==="users"?i.jsx(SF.AdminUsersPanel,{users:S,currentId:a.id,onChanged:()=>Ie(!1)}):null,']] ) {
  try { await esbuild.transform(mk(rep), { loader: 'js', format: 'esm' }); console.log('OK  ', name); }
  catch (e) { console.log('FAIL', name, String(e.message).split('\n')[1]); }
}

