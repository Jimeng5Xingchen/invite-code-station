import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const a = 'i.jsx("p",{className:"truncate text-[16px] font-semibold text-neutral-900","data-testid":"profile-username",children:a.nickname||a.username})';
console.log('profile username anchor:', s.split(a).length - 1);
const b = 'i.jsx("p",{className:"mt-0.5 truncate text-[12px] text-neutral-400",children:["@",a.username]})';
console.log('@username anchor:', s.split(b).length - 1);
const c = 'i.jsx("p",{className:"truncate text-[16px] font-semibold text-neutral-900"';
console.log('generic profile-username p:', s.split(c).length - 1);

