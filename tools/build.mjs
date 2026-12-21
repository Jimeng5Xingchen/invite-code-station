import fs from 'fs';
import path from 'path';
import * as esbuild from 'esbuild';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SRC = path.join(ROOT, 'src');
const APP = path.join(ROOT, 'app-v15');
const DIST = path.join(ROOT, 'dist');
const PREVIEW = path.join(ROOT, 'preview');
const BUNDLE = path.join(APP, 'assets', 'index-BprGvlr8.js');
const CSS = path.join(APP, 'assets', 'index-CyUW4Okg.css');
const log = (...a) => console.log(...a);

async function buildModule() {
  fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
  for (const name of ['notify', 'site']) {
    const outfile = path.join(DIST, 'assets', name + '.js');
    await esbuild.build({
      entryPoints: [path.join(SRC, name + '.jsx')],
      outfile, bundle: false, format: 'esm', target: ['es2020'],
      jsx: 'transform', jsxFactory: 'h', jsxFragment: 'Fragment',
      legalComments: 'none', logLevel: 'warning',
    });
    // 源码里的模块间 import 用 .jsx 扩展名，产物里是 .js，这里做一次路径重写
    const code = fs
      .readFileSync(outfile, 'utf8')
      .replace(/from\s*"\.\/([a-z]+)\.jsx"/g, 'from "./$1.js"')
      .replace(/from\s*'\.\/([a-z]+)\.jsx'/g, "from './$1.js'");
    fs.writeFileSync(outfile, code);
    log('[build]', name + '.jsx ->', path.relative(ROOT, outfile));
  }
}

/* 用花括号配对替换整个函数，避免手抄长函数体出错 */
function replaceFunction(src, name, code) {
  const head = 'function ' + name + '(';
  const idx = src.indexOf(head);
  if (idx < 0) throw new Error('function not found: ' + name);
  // 先跳过参数列表（参数里可能有解构 {}），再定位函数体左花括号
  let i = idx + head.length;
  let pdepth = 1;
  while (i < src.length && pdepth > 0) {
    const ch = src[i];
    if (ch === '(') pdepth++;
    else if (ch === ')') pdepth--;
    i++;
  }
  while (i < src.length && src[i] !== '{') i++;
  const open = i;
  let depth = 0, end = -1;
  for (let k = open; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
  }
  if (end < 0) throw new Error('unbalanced braces: ' + name);
  return src.slice(0, idx) + code + src.slice(end);
}

export const RANGE_PATCHES = [
  {
    name: '24 用户管理替换为增强面板（创建/封禁/修改/删除）',
    start: '!O&&x==="users"?',
    end: '!O&&x==="invites"?',
    keepEnd: true,
    replacement:
      '!O&&x==="users"?i.jsx(SF.AdminUsersPanel,{users:S,currentId:a.id,onChanged:()=>Ie(!1)}):null,',
  },
  {
    name: '17 导航栏替换为应用栏组件',
    start: 'i.jsx("nav",{className:"tabbar-safe-bottom fixed inset-x-0 bottom-0 z-50',
    end: ',q.key))})})',
    replacement:
      'i.jsx(SF.AppBar,{tabs:Cp,active:u,onSelect:(k)=>{x(k);SF.persistTab(k)},icon:bp,' +
      'onSearch:()=>{x("library");SF.persistTab("library");window.setTimeout(()=>{' +
      'const el=document.querySelector(\'[data-testid="library-search"]\');' +
      'if(el&&el.focus)el.focus();},80)}})',
  },
];

export const PATCHES = [
  {
    name: '23 我的页面展示用户 ID 码（注册序号）',
    find: 'i.jsx("p",{className:"truncate text-[16px] font-semibold text-neutral-900","data-testid":"profile-username",children:a.nickname||a.username})',
    replace: 'i.jsx("p",{className:"truncate text-[16px] font-semibold text-neutral-900","data-testid":"profile-username",children:a.nickname||a.username}),i.jsx(SF.UserIdBadge,{user:a})',
  },
  {
    name: '22 管理台移除刷新按钮（已有 120s 自动刷新）',
    find: 'i.jsx(ee,{variant:"secondary",onClick:()=>void Ie(!1),disabled:ll,testId:"admin-refresh",children:re?"刷新中…":"刷新"})',
    replace: '',
  },
  {
    name: '25 通知中心移除刷新按钮（已有 120s 自动刷新）',
    find: ',i.jsx(ee,{variant:"secondary",onClick:()=>void ge(!1),disabled:Y,testId:"notification-refresh",children:Y?"刷新中…":"刷新"})',
    replace: '',
  },
  {
    name: '29 发布页插入「邀请码形式」下拉选择',
    find: 'Z.id))})]}),i.jsx(ct,{label:x==="link"',
    replace: 'Z.id))})]}),i.jsx(SF.InviteFormSelect,{label:"邀请码形式"}),i.jsx(ct,{label:x==="link"',
  },
  {
    name: '30 发布时带上邀请码形式',
    find: 'const z=await Uf({code:Z,codeType:pe,maxUses:ce,',
    replace: 'const z=await Uf({code:Z,codeType:pe,form:SF.getInviteForm(),maxUses:ce,',
  },
  {
    name: '31 码库列表合并邀请码形式（分类筛选同步过滤演示数据）',
    find: 'const[J,$]=await Promise.all([yc(y,R,L,b),xs()]);c(J),x($),re(!1),he(!1)',
    replace: 'const[J,$]=await Promise.all([yc(y,R,L,b),xs()]);await NF.loadInviteForms();c(await SF.filterDemoRows(NF.applyInviteForms(J))),x(await SF.filterDemoRows($)),re(!1),he(!1)',
  },
  {
    name: '32 我的发布合并邀请码形式',
    find: 'const O=await yc(void 0,void 0,"all");y(O.filter(q=>q.publisherId===a.id)),R(!1)',
    replace: 'const O=await yc(void 0,void 0,"all");await NF.loadInviteForms();y((await SF.filterDemoRows(NF.applyInviteForms(O))).filter(q=>q.publisherId===a.id)),R(!1)',
  },
  {
    name: '33 管理台邀请码列表合并邀请码形式',
    find: 'const[F,Ce,Ct,Pn,An,Mn]=await Promise.all([Yf(),Hf(),Wf(),xs(),wc(),ma(!0)])',
    replace: 'await NF.loadInviteForms();const[F,Ce,Ct,Pn,An,Mn]=await Promise.all([Yf(),Hf(),Wf(),xs(),wc(),ma(!0)])',
  },
  {
    name: '34 码库 / 管理台卡片显示「邀请码 / 兑换码」徽章',
    find: 'i.jsx("span",{className:`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${N.codeType==="link"?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700"}`,children:oa(N.codeType)})',
    replace: 'i.jsx("span",{className:`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${N.codeType==="link"?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700"}`,children:oa(N.codeType)}),N.form?i.jsx("span",{className:"inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700",children:kc(N.form)}):null',
  },
  {
    name: '35 我的发布卡片显示「邀请码 / 兑换码」徽章',
    find: 'i.jsx("span",{className:`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${O.codeType==="link"?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700"}`,children:oa(O.codeType)})',
    replace: 'i.jsx("span",{className:`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${O.codeType==="link"?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700"}`,children:oa(O.codeType)}),O.form?i.jsx("span",{className:"shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700",children:kc(O.form)}):null',
  },
  {
    name: '36 管理台邀请码卡片显示「邀请码 / 兑换码」徽章',
    find: 'i.jsx("span",{className:`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${h.codeType==="link"?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700"}`,children:oa(h.codeType)})',
    replace: 'i.jsx("span",{className:`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${h.codeType==="link"?"bg-sky-50 text-sky-700":"bg-violet-50 text-violet-700"}`,children:oa(h.codeType)}),h.form?i.jsx("span",{className:"shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700",children:kc(h.form)}):null',
  },
  {
    name: '37 管理台活动卡移除「码管理」按钮',
    find: 'i.jsx(ee,{onClick:()=>oe(h),testId:`admin-activity-codes-${h.id}`,children:"码管理"}),',
    replace: '',
  },
  {
    name: '40 通知中心过滤演示数据',
    find: 'const fe=await ma(!1);fe?(x(fe),re(""),he(Date.now()))',
    replace: 'const fe=await ma(!1);fe?(x(await SF.filterDemoRows(fe)),re(""),he(Date.now()))',
  },
  {
    name: '41 活动页过滤演示数据',
    find: 'const L=await wc();if(!S)return;const V=L.filter(M=>M.enabled),b=await Promise.all(V.map(async M=>({project:M,codes:await pa(M.id)??[]})))',
    replace: 'const L=await SF.filterDemoRows(await wc());if(!S)return;const V=L.filter(M=>M.enabled),b=await Promise.all(V.map(async M=>({project:M,codes:await SF.filterDemoRows(await pa(M.id)??[])})))',
  },
  {
    name: '42 管理台各列表过滤演示数据',
    find: 'F?R(F):st.push("统计"),Ce?L(Ce):st.push("用户列表"),Ct?b(Ct):st.push("邀请码列表"),Pn?Y(Pn):st.push("分类列表"),An?ze(An):st.push("活动列表"),Mn?J(Mn):st.push("通知列表")',
    replace: 'F?R(F):st.push("统计"),Ce?L(await SF.filterDemoRows(Ce)):st.push("用户列表"),Ct?b(await SF.filterDemoRows(Ct)):st.push("邀请码列表"),Pn?Y(await SF.filterDemoRows(Pn)):st.push("分类列表"),An?ze(await SF.filterDemoRows(An)):st.push("活动列表"),Mn?J(await SF.filterDemoRows(Mn)):st.push("通知列表")',
  },
  {
    // Modal 组件（bn）移动端是底部抽屉（items-end + rounded-t-2xl），
    // 统一改成居中弹窗：上下左右都居中，四角圆角，PC 端行为不变。
    name: '43 Modal 容器改为居中（去掉底部对齐）',
    find: 'fixed inset-0 z-[90] flex items-end justify-center sm:items-center',
    replace: 'fixed inset-0 z-[90] flex items-center justify-center p-4',
  },
  {
    name: '44 Modal 面板改为居中圆角卡片',
    find: 'relative w-full max-w-[420px] rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl',
    replace: 'relative nf-modal-panel w-full max-w-[420px] rounded-2xl bg-white p-5 shadow-xl',
  },
  {
    name: '38 管理台移除活动码管理弹窗（入口已下线）',
    find: ',se?i.jsx(up,{activity:se,onClose:()=>oe(null),onChanged:()=>void Ie(!1)}):null',
    replace: '',
  },  {
    // 「我的」页面的入口栅格：通知中心 / 我的发布 / 管理台 在同一个 children 数组里，
    // 「关于本站」插在数组末尾，PC 端才会和其它入口一起平铺。
    // 隐私协议 / 使用须知 / 服务条款不单独占入口，从「关于本站」页里进入。
    name: '27 我的页面增加「关于本站」入口',
    find: 'accent:!0}):null]})',
    replace:
      'accent:!0}):null,' +
      'i.jsx(SF.ProfileLegalEntry,{kind:"about"})' +
      ']})',
  },
  {
    name: '28 应用容器挂载关于页 / 协议页浮层宿主',
    find: 'i.jsx(Ep,{open:y,onClose:()=>k(!1)})]}),R&&a?i.jsx(fp,',
    replace: 'i.jsx(Ep,{open:y,onClose:()=>k(!1)}),i.jsx(SF.LegalHost,{})]}),R&&a?i.jsx(fp,',
  },
  {
    name: '26 码库大标题：无项目名时不显示（避免与下方复制框重复）',
    find: 'i.jsx("p",{className:`truncate text-[15px] font-semibold ${J?"text-neutral-400 line-through":"text-neutral-900"}`,children:N.projectName||N.code})',
    replace: 'N.projectName?i.jsx("p",{className:`truncate text-[15px] font-semibold ${J?"text-neutral-400 line-through":"text-neutral-900"}`,children:N.projectName}):null',
  },
  {
    name: '20 管理台统计卡移入「数据概括」标签',
    find: 'i.jsxs("div",{className:"grid grid-cols-3 gap-3",children:[i.jsx(sa,{label:"注册用户",value:(k==null?void 0:k.users)??null,testId:"admin-stats-users"}),i.jsx(sa,{label:"邀请码",value:(k==null?void 0:k.invites)??null,testId:"admin-stats-invites"}),i.jsx(sa,{label:"累计复制",value:(k==null?void 0:k.copies)??null,testId:"admin-stats-copies"})]}),',
    replace: '',
  },
  {
    name: '01 分段控件支持横向滚动',
    find: '"inline-flex rounded-xl bg-neutral-100 p-1"',
    replace: '"inline-flex rounded-xl bg-neutral-100 p-1"+(x==="admin-tab"?" nf-scroll-x":"")',
  },
  {
    name: '02 分段按钮不压缩',
    find: 'rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors',
    replace: 'shrink-0 whitespace-nowrap rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors',
  },
  {
    name: '03 管理台新增「数据概括」「邮件与规则」「站点设置」标签',
    find: '{value:"notifications",label:"通知管理"}',
    replace: '{value:"overview",label:"数据概括"},{value:"notifications",label:"通知管理"},{value:"mail",label:"邮件与规则"},{value:"site",label:"站点设置"}',
  },
  {
    name: '04 管理台内容区插入数据概括/邮件/站点设置面板',
    find: '!O&&x==="users"?',
    replace: '!O&&x==="overview"?i.jsx(SF.AdminOverviewPanel,{}):!O&&x==="mail"?i.jsx(NF.AdminMailPanel,{}):!O&&x==="site"?i.jsx(SF.AdminSitePanel,{}):!O&&x==="users"?',
  },
  {
    name: '05 通知列表合并到期提醒',
    find: 'return!x.success||!x.data?null:x.data.map(y=>np(y))',
    replace: 'const b=!x.success||!x.data?null:x.data.map(y=>np(y));return b?(a?b:b.concat(await NF.listExpiryNotices())):b',
  },
  {
    name: '07 通知中心加载时水合已读态',
    find: 'ge=async z=>{z?M(!0):O(!0);const fe=await ma(!1);',
    replace: 'ge=async z=>{z?M(!0):O(!0);await NF.hydrateReadState();V(Xr());const fe=await ma(!1);',
  },
  {
    name: '08 我的页面未读数走数据库（同时过滤演示通知）',
    find: 'ma(!1).then(M=>{if(!b||!M)return;const Y=Xr();L(M.filter(O=>!Y.has(O.id)).length)})',
    replace: 'NF.hydrateReadState().then(()=>ma(!1)).then(M=>{if(!b||!M)return;const Y=Xr();L((M.filter(O=>!Y.has(O.id))).filter(O=>!SF.isDemoRecord(O&&O.id)).length)})',
  },
  {
    name: '46 编辑邀请码弹窗分类下拉过滤演示数据',
    find: 'xs().then(ae)',
    replace: 'xs().then(async v=>ae(await SF.filterDemoRows(v)))',
  },
  {
    name: '47 分类管理列表过滤演示数据',
    find: 'xs().then(q)',
    replace: 'xs().then(async v=>q(await SF.filterDemoRows(v)))',
  },
  {
    name: '09 发布通知时触发邮件入队',
    find: 'return x.success?{ok:!0}:{ok:!1,message:x.message||"创建通知失败，请稍后重试"}',
    replace: 'return x.success?(NF.onNotificationUpsert({id:u,title:c,content:a.content.trim(),type:a.type,enabled:a.enabled}),{ok:!0}):{ok:!1,message:x.message||"创建通知失败，请稍后重试"}',
  },
  {
    name: '10 更新通知时触发邮件入队',
    find: 'binds:[u,c.content.trim(),c.type,c.enabled?1:0,a],timeoutMs:6e3});return x.success?{ok:!0}:{ok:!1,message:x.message||"保存失败，请稍后重试"}',
    replace: 'binds:[u,c.content.trim(),c.type,c.enabled?1:0,a],timeoutMs:6e3});return x.success?(NF.onNotificationUpsert({id:a,title:u,content:c.content.trim(),type:c.type,enabled:c.enabled}),{ok:!0}):{ok:!1,message:x.message||"保存失败，请稍后重试"}',
  },
  {
    name: '14 用户设置插入改密码与账号邮箱卡片',
    find: 'i.jsxs("div",{className:"mt-6 rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm",children:[i.jsxs("div",{className:"mb-3 flex items-center gap-3",children:[i.jsx("span",{className:"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"',
    replace: 'i.jsx(SF.AccountSecurityCard,{user:a}),i.jsxs("div",{className:"mt-6 rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm",children:[i.jsxs("div",{className:"mb-3 flex items-center gap-3",children:[i.jsx("span",{className:"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"',
  },
  {
    name: '15 码库页顶部插入站点信息条',
    find: 'i.jsxs("div",{className:"page-safe-top flex min-h-screen flex-col px-5 pb-28",children:[i.jsxs("div",{className:"mb-4 flex gap-2"',
    replace: 'i.jsxs("div",{className:"page-safe-top flex min-h-screen flex-col px-5 pb-28",children:[i.jsx(SF.SiteBar,{}),i.jsxs("div",{className:"mb-4 flex gap-2"',
  },
  {
    name: '18 码库页搜索行加标记类（PC 端隐藏，改用顶栏搜索图标）',
    find: 'i.jsxs("div",{className:"mb-4 flex gap-2",children:[',
    replace: 'i.jsxs("div",{className:"nf-library-search mb-4 flex gap-2",children:[',
  },
  {
    name: '19 码库页监听顶栏搜索事件',
    find: '},[L,b]);const le=()=>{T()},',
    replace:
      '},[L,b]);j.useEffect(()=>{const nfH=async(e)=>{const kw=e&&e.detail?e.detail:"";' +
      'k(kw);const N=await yc(kw,R,L,b);c(N);};' +
      'window.addEventListener("invite_station:search",nfH);' +
      'return()=>window.removeEventListener("invite_station:search",nfH)},[]);' +
      'const le=()=>{T()},',
  },
  {
    name: '12 通知中心底部插入邮件订阅卡片',
    find: ',z.id)})})]})}',
    // 在根 children 数组的 ']' 之前插入，保证元素落在数组内
    replace: ',z.id)})})' + ',i.jsx(NF.MailSubscriptionCard,{})' + ']})}',
  },
  {
    name: '13 注入模块依赖',
    find: 'const _c=document.getElementById("root")',
    replace: 'NF.init({React:j,jsxRuntime:i,UI:{Tabs:or,Button:ee,Input:ct,Textarea:ar,Confirm:Pt,Stat:sa,Avatar:dp,Modal:bn},API:{listInvites:()=>yc("","","all")},FMT:{time:Lt},useToast:Et});SF.init({React:j,jsxRuntime:i,UI:{Tabs:or,Button:ee,Input:ct,Textarea:ar,Confirm:Pt,Stat:sa,Avatar:dp,Modal:bn},API:{login:Mf,register:Of,hashPassword:gc,setSession:hs,getUserById:vc,chooseImage:function(){return window.lingguang.chooseImage.apply(null,arguments)},uploadImage:function(){return window.lingguang.uploadImage.apply(null,arguments)}},FMT:{time:Lt},useToast:Et});const _c=document.getElementById("root")',
  },
  {
    name: '45 标签页从本地存储恢复（刷新后停留原页面）',
    find: '[u,x]=j.useState("library")',
    replace: '[u,x]=j.useState(()=>SF.restoreTab())',
  },
  {
    name: '48 游客会话跳过数据库校验直接放行',
    find: 'const q=ia();if(!q||!q.id){c(null);return}vc(q.id).then(re=>{re?(hs(re),c(re)):(ms(),c(null))})',
    replace: 'const q=ia();if(!q||!q.id){c(null);return}if(q.id==="guest"){c(q);return}vc(q.id).then(re=>{re?(hs(re),c(re)):(ms(),c(null))})',
  },
  {
    name: '49 我的页功能浮层刷新后恢复（管理台/通知中心/我的发布/用户设置）',
    find: '),[y,k]=j.useState(!1),[R,S]=j.useState(!1),[L,V]=j.useState(!1),[b,M]=j.useState(!1),[Y,O]=j.useState(!1);',
    replace:
      '),[y,k]=j.useState(!1),' +
      '[R,S]=j.useState(()=>SF.restoreOverlay("admin")),' +
      '[L,V]=j.useState(()=>SF.restoreOverlay("notifications")),' +
      '[b,M]=j.useState(()=>SF.restoreOverlay("settings")),' +
      '[Y,O]=j.useState(()=>SF.restoreOverlay("mine"));',
  },
  {
    name: '50 打开功能浮层时记录状态',
    find: 'onOpenSettings:()=>M(!0),onOpenNotifications:()=>V(!0),onOpenMine:()=>O(!0),onOpenAdmin:()=>S(!0)',
    replace:
      'onOpenSettings:()=>{SF.persistOverlay("settings");M(!0)},' +
      'onOpenNotifications:()=>{SF.persistOverlay("notifications");V(!0)},' +
      'onOpenMine:()=>{SF.persistOverlay("mine");O(!0)},' +
      'onOpenAdmin:()=>{SF.persistOverlay("admin");S(!0)}',
  },
  {
    name: '51 返回时清除浮层状态（管理台）',
    find: 'onBack:()=>S(!1)',
    replace: 'onBack:()=>{SF.clearOverlay();S(!1)}',
  },
  {
    name: '52 返回时清除浮层状态（通知中心）',
    find: 'onBack:()=>V(!1)',
    replace: 'onBack:()=>{SF.clearOverlay();V(!1)}',
  },
  {
    name: '53 返回时清除浮层状态（我的发布）',
    find: 'onBack:()=>O(!1)',
    replace: 'onBack:()=>{SF.clearOverlay();O(!1)}',
  },
  {
    name: '54 返回时清除浮层状态（用户设置）',
    find: 'onBack:()=>M(!1),onLogout:()=>c(null)',
    replace: 'onBack:()=>{SF.clearOverlay();M(!1)},onLogout:()=>{SF.clearOverlay();c(null)}',
  },
];

export const FN_PATCHES = [
  {
    // 注意：原函数是 async function Uf(...)，replaceFunction 会保留 'async ' 前缀，
    // 所以这里只写 function Uf(...)，不要重复写 async。
    name: '39 发布邀请码时写入「形式」文档（scope=invite_form）',
    fn: 'Uf',
    code:
      'function Uf(a){try{const c=cr(),u=ur(),x=typeof a.expiresAt==="number"&&a.expiresAt>0?a.expiresAt:0,y=typeof a.maxUses==="number"&&a.maxUses>0?Math.floor(a.maxUses):0,k=await window.lingguang.db.execute({sql:"INSERT INTO invites (id, project_name, code, code_type, description, category_id, publisher_id, publisher_name, copy_count, created_at, expires_at, max_uses) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",binds:[c,"",a.code.trim(),a.codeType,a.description.trim(),(a.categoryId||"").trim(),a.publisherId,a.publisherName,0,u,x,y],timeoutMs:6e3});if(k.success&&a.form){await window.lingguang.db.execute({sql:"INSERT OR REPLACE INTO app_documents (scope, id, data, updated_at) VALUES (?, ?, ?, ?)",binds:["invite_form",c,JSON.stringify({form:a.form}),Date.now()],timeoutMs:6e3})}return k.success?{ok:!0}:{ok:!1,message:k.message||"发布失败，请稍后重试"}}catch{return{ok:!1,message:"网络异常，请稍后重试"}}}',
  },
  {
    name: '06 已读态读取合并数据库缓存',
    fn: 'Xr',
    code: 'function Xr(){const s=new Set;try{const a=window.localStorage.getItem(jc);if(a){const c=JSON.parse(a),u=Array.isArray(c)?c:[];for(const x of u)if(typeof x==="string")s.add(x)}}catch{}try{if(NF&&NF.readCacheIds)NF.readCacheIds().forEach(x=>s.add(x))}catch{}return s}',
  },
  {
    name: '16 登录注册页替换为增强版认证页',
    fn: 'pp',
    code: 'function pp({onAuthed:a}){return i.jsx(SF.AuthScreen,{onAuthed:a})}',
  },
  {
    name: '11 已读态写库',
    fn: 'dc',
    code: 'function dc(a){try{const c=Xr();for(const u of a)u&&c.add(u);window.localStorage.setItem(jc,JSON.stringify(Array.from(c)))}catch{}try{if(NF&&NF.markRead)NF.markRead(a)}catch{}}',
  },
];

function applyPatches(source) {
  let out = source;
  for (const p of PATCHES) {
    const n = out.split(p.find).length - 1;
    if (p.replaceAll) {
      if (n < 1) throw new Error('anchor not found: ' + p.name);
      out = out.split(p.find).join(p.replace);
      log('  OK', p.name, '(×' + n + ')');
      continue;
    }
    if (n !== 1) throw new Error('anchor not unique: ' + p.name + ' (hits ' + n + ')');
    out = out.replace(p.find, p.replace);
    log('  OK', p.name);
  }
  for (const p of FN_PATCHES) {
    out = replaceFunction(out, p.fn, p.code);
    log('  OK', p.name);
  }
  for (const p of RANGE_PATCHES) {
    const i = out.indexOf(p.start);
    if (i < 0) throw new Error('range start not found: ' + p.name);
    const j = out.indexOf(p.end, i);
    if (j < 0) throw new Error('range end not found: ' + p.name);
    // keepEnd=true：保留结束标记（它是下一个分支的前缀，不能被替换吃掉）
    const tail = p.keepEnd ? out.slice(j) : out.slice(j + p.end.length);
    out = out.slice(0, i) + p.replacement + tail;
    log('  OK', p.name);
  }
  return 'import*as NF from "./notify.js";import*as SF from "./site.js";\n' + out;
}

function validateClasses() {
  const available = new Set(
    fs.readFileSync(path.join(ROOT, 'tools', 'css-classes-v15.txt'), 'utf8').split('\n'),
  );
  const custom = new Set([
    ...fs.readFileSync(path.join(SRC, 'notify.css'), 'utf8').matchAll(/\.([A-Za-z0-9_-]+)/g),
    ...fs.readFileSync(path.join(SRC, 'pc.css'), 'utf8').matchAll(/\.([A-Za-z0-9_-]+)/g),
    ...fs.readFileSync(path.join(SRC, 'safearea.css'), 'utf8').matchAll(/\.([A-Za-z0-9_-]+)/g),
  ].map((m) => m[1]));
  const used = new Set();
  for (const name of ['notify', 'site']) {
    const js = fs.readFileSync(path.join(DIST, 'assets', name + '.js'), 'utf8');
    for (const m of js.matchAll(/className:\s*"([^"]*)"/g)) {
      m[1].split(/\s+/).filter(Boolean).forEach((t) => used.add(t));
    }
    for (const m of js.matchAll(/className:\s*`([^`]*)`/g)) {
      m[1].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean).forEach((t) => used.add(t));
    }
  }
  const unknown = [...used].filter(
    (t) => !available.has(t) && !custom.has(t) && !t.includes('$'+'{') && !t.endsWith('-'),
  );
  if (unknown.length) log('[validate] WARN 预编译 CSS 中不存在的类：', unknown.join(' | '));
  else log('[validate] OK 全部类名均可用');
  return unknown;
}

function buildHtml(withMock) {
  let html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  html = html.replace(/\s*<base href="[^"]*">/, '');
  html = html.replace('./assets/index-BprGvlr8.js', './assets/app.js');
  html = html.replace('./assets/index-CyUW4Okg.css', './assets/app.css');
  html = html.replace(
    '</head>',
    '    <link rel="stylesheet" href="./assets/notify.css">\n    <link rel="stylesheet" href="./assets/pc.css">\n    <link rel="stylesheet" href="./assets/safearea.css">\n    <link rel="stylesheet" href="./assets/dark.css">\n</head>',
  );
  if (withMock) {
    html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
    html = html.replace(
      '<script type="module" crossorigin="" src="./assets/app.js"></script>',
      '<script defer src="./vendor/sql-wasm.js"></script>\n' +
        '    <script defer src="./mock-platform.js"></script>\n' +
        '    <script type="module" crossorigin="" src="./assets/app.js"></script>',
    );
  }
  return html;
}

async function main() {
  fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
  log('[build] 编译新增模块');
  await buildModule();
  log('[build] 应用补丁');
  const bundle = fs.readFileSync(BUNDLE, 'utf8');
  const patched = applyPatches(bundle);
  fs.writeFileSync(path.join(DIST, 'assets', 'app.js'), patched);
  try {
    await esbuild.transform(patched, { loader: 'js', format: 'esm' });
    log('[build] ✓ patched bundle syntax OK');
  } catch (e) {
    throw new Error('patched bundle syntax error: ' + (e && e.message));
  }
  log('[build] 复制静态资源');
  fs.copyFileSync(path.join(APP, 'base.js'), path.join(DIST, 'base.js'));
  fs.copyFileSync(CSS, path.join(DIST, 'assets', 'app.css'));
  fs.copyFileSync(path.join(SRC, 'notify.css'), path.join(DIST, 'assets', 'notify.css'));
  fs.copyFileSync(path.join(SRC, 'pc.css'), path.join(DIST, 'assets', 'pc.css'));
  fs.copyFileSync(path.join(SRC, 'safearea.css'), path.join(DIST, 'assets', 'safearea.css'));
  fs.copyFileSync(path.join(SRC, 'dark.css'), path.join(DIST, 'assets', 'dark.css'));
  log('[build] 生成 index.html');
  fs.writeFileSync(path.join(DIST, 'index.html'), buildHtml(false));
  fs.mkdirSync(path.join(PREVIEW, 'assets'), { recursive: true });
  for (const n of ['app.js', 'app.css', 'notify.js', 'site.js', 'notify.css', 'pc.css', 'safearea.css', 'dark.css']) {
    fs.copyFileSync(path.join(DIST, 'assets', n), path.join(PREVIEW, 'assets', n));
  }
  fs.copyFileSync(path.join(DIST, 'base.js'), path.join(PREVIEW, 'base.js'));
  fs.writeFileSync(path.join(PREVIEW, 'index.html'), buildHtml(true));
  log('[build] preview 自包含（mock 运行时 + wasm）');
  fs.copyFileSync(path.join(ROOT, 'mock-platform.js'), path.join(PREVIEW, 'mock-platform.js'));
  fs.cpSync(path.join(ROOT, 'vendor'), path.join(PREVIEW, 'vendor'), { recursive: true });
  log('[build] 同步根目录演示版（GitHub Pages / Docker / Workers 同源）');
  for (const f of ['index.html', 'base.js', 'mock-platform.js']) {
    fs.copyFileSync(path.join(PREVIEW, f), path.join(ROOT, f));
  }
  fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
  for (const f of fs.readdirSync(path.join(PREVIEW, 'assets'))) {
    fs.copyFileSync(path.join(PREVIEW, 'assets', f), path.join(ROOT, 'assets', f));
  }
  const unknown = validateClasses();
  log('[build] done');
  if (unknown.length) process.exitCode = 2;
}

if (process.argv[1] && process.argv[1].endsWith('build.mjs')) {
  main().catch((e) => {
    console.error('[build] FAILED:', e.message);
    process.exit(1);
  });
}

