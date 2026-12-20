import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
console.log('start marker hits:', s.split('!O&&x==="users"?').length - 1);
console.log('end marker hits:', s.split('!O&&x==="invites"?').length - 1);
const i = s.indexOf('!O&&x==="users"?');
console.log('first @', i);
console.log(JSON.stringify(s.slice(i, i + 160)));

