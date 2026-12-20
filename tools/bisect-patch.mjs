import fs from 'fs';
import * as esbuild from 'esbuild';
import { PATCHES, RANGE_PATCHES, FN_PATCHES } from './build.mjs';

const src = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js', 'utf8');
let cur = src;
const check = async () => {
  try { await esbuild.transform(cur, { loader: 'js', format: 'esm' }); return null; }
  catch (e) { return String(e.message).split('\n').slice(0,3).join(' '); }
};

for (const p of PATCHES) {
  const n = cur.split(p.find).length - 1;
  if (n !== 1) { console.log('ANCHOR MISS', p.name, n); continue; }
  cur = cur.replace(p.find, p.replace);
  const err = await check();
  console.log(err ? 'FAIL ' : 'ok   ', p.name, err || '');
  if (err) break;
}
for (const p of FN_PATCHES) {
  const head = 'function ' + p.fn + '(';
  const idx = cur.indexOf(head);
  let i = idx + head.length, pd = 1;
  while (i < cur.length && pd > 0) { const ch = cur[i]; if (ch==='(') pd++; else if (ch===')') pd--; i++; }
  while (i < cur.length && cur[i] !== '{') i++;
  const open = i;
  let depth = 0, end = -1;
  for (let k = open; k < cur.length; k++) { if (cur[k]==='{') depth++; else if (cur[k]==='}') { depth--; if (!depth) { end = k+1; break; } } }
  cur = cur.slice(0, idx) + p.code + cur.slice(end);
  const err = await check();
  console.log(err ? 'FAIL ' : 'ok   ', p.name, err || '');
  if (err) break;
}
for (const p of RANGE_PATCHES) {
  const i = cur.indexOf(p.start);
  const j = cur.indexOf(p.end, i);
  if (i < 0 || j < 0) { console.log('RANGE MISS', p.name); continue; }
  cur = cur.slice(0, i) + p.replacement + cur.slice(j + p.end.length);
  const err = await check();
  console.log(err ? 'FAIL ' : 'ok   ', p.name, err || '');
  if (err) break;
}
