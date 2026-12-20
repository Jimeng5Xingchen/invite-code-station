import fs from 'fs';
const input = process.argv[2] || '/workspace/app-v15/assets/index-CyUW4Okg.css';
const output = process.argv[3] || '/workspace/tools/css-classes-v15.txt';
const css = fs.readFileSync(input, 'utf8');
const classes = new Set();
for (const chunk of css.split('}')) {
  const head = chunk.split('{')[0];
  if (!head) continue;
  for (const m of head.matchAll(/\.((?:\\.|[A-Za-z0-9_-])+)/g)) {
    classes.add(m[1].replace(/\\(.)/g, '$1'));
  }
}
const arr = [...classes].sort();
fs.writeFileSync(output, arr.join('\n'));
console.log(input, '->', output, ':', classes.size, 'classes');
