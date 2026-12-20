import fs from 'fs';
const s = fs.readFileSync('/workspace/app-v15/assets/index-BprGvlr8.js','utf8');
for (const k of ['function gc(','function hs(','function vc(','function Mf(','function Of(']) {
  console.log(k, s.includes(k));
}
console.log('--- gc 定义 ---');
const i = s.indexOf('function gc(');
console.log(JSON.stringify(s.slice(i, i + 220)));
console.log('--- hs 定义 ---');
const j = s.indexOf('function hs(');
console.log(JSON.stringify(s.slice(j, j + 180)));
console.log();
const anchors = [
 ['P2 夜间模式卡', 'i.jsxs("div",{className:"mt-6 rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm",children:[i.jsx("div",{className:"mb-3 flex items-center gap-3",children:[i.jsx("span",{className:"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"'],
 ['P3 管理台tabs', '{value:"notifications",label:"通知管理"},{value:"mail",label:"邮件与规则"}'],
 ['P4 管理台分支', '!O&&x==="mail"?i.jsx(NF.AdminMailPanel,{}):!O&&x==="users"?'],
 ['P5 码库页根', 'i.jsxs("div",{className:"page-safe-top flex min-h-screen flex-col px-5 pb-28",children:[i.jsxs("div",{className:"mb-4 flex gap-2"'],
 ['P6 init', 'NF.init({React:j,jsxRuntime:i,UI:{Tabs:or,Button:ee,Input:ct,Textarea:ar,Confirm:Pt,Stat:sa,Avatar:dp,Modal:bn},API:{listInvites:()=>yc("","","all")},FMT:{time:Lt},useToast:Et});const _c=document.getElementById("root")'],
 ['P1 登录页函数', 'function pp({onAuthed:a})'],
];
for (const [n, a] of anchors) {
  const c = s.split(a).length - 1;
  console.log((c === 1 ? 'OK  ' : 'MISS') + ' ' + c + '  ' + n);
}

