import fs from 'fs';
const s = fs.readFileSync('/workspace/dist/assets/app.js','utf8');
const i = s.indexOf('SF.AdminUsersPanel');
console.log(JSON.stringify(s.slice(i-500, i+320)));

