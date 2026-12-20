import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
const a = 'i.jsxs("div",{className:"page-safe-top fixed inset-0 z-[80] overflow-y-auto bg-[#F7F5F1] px-5 pb-28",children:[i.jsxs("div",{className:"mb-5 flex items-center gap-3",children:[i.jsx("button",{type:"button",onClick:c,"data-testid":"admin-back"';
console.log('admin root anchor:', s.split(a).length - 1);
const b = 'i.jsxs("div",{className:"grid grid-cols-3 gap-3",children:[i.jsx(sa,{label:"注册用户"';
console.log('admin stats anchor:', s.split(b).length - 1);
const c = 'i.jsxs("div",{className:"grid grid-cols-3 gap-3"';
console.log('stats container generic:', s.split(c).length - 1);

