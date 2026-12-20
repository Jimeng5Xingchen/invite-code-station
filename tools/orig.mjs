import fs from 'fs';
import * as esbuild from 'esbuild';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
try {
  await esbuild.transform(s, { loader: 'js', format: 'esm' });
  console.log('ORIGINAL parses OK');
} catch (e) {
  console.log('ORIGINAL FAILS:', String(e.message).split('\n').slice(0,3).join(' | '));
  const m = String(e.message).match(/<stdin>:(\d+):(\d+)/);
  if (m) {
    const parts = s.split('\n');
    const off = parts.slice(0, Number(m[1])-1).reduce((a,l)=>a+l.length+1,0);
    const pos = off + Number(m[2]);
    console.log('CONTEXT:', JSON.stringify(s.slice(pos-260, pos+120)));
  }
}

