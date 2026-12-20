import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const start = '!O&&x==="users"?', end = '!O&&x==="invites"?';
const i = s.indexOf(start), j = s.indexOf(end, i);
const seg = s.slice(i, j);
const count = (t, a, b) => t.split(a).length - t.split(b).length;
console.log('seg ( vs ):', count(seg,'(',')'), '| { vs }:', count(seg,'{','}'), '| [ vs ]:', count(seg,'[',']'));
console.log('before ( vs ):', count(s.slice(0,i),'(',')'), '| after ( vs ):', count(s.slice(j),'(',')'));
console.log('before { vs }:', count(s.slice(0,i),'{','}'), '| after { vs }:', count(s.slice(j),'{','}'));

