import re
BS=chr(92)
A='/workspace'
def rd(p):
    return open(A+'/'+p,encoding='utf-8').read()
def tokens(sel):
    out=set()
    for p in sel.replace('>',' ').replace('+',' ').replace('~',' ').split():
        if not p.startswith('.'):
            continue
        n=p[1:]
        for stop in (':','[','.','#','('):
            i=n.find(stop)
            if i>=0:
                n=n[:i]
        if n:
            out.add(n.replace(BS+'/', '/'))
    return out
def used_classes(js):
    out=set()
    i=0
    KEY='className:'
    while True:
        i=js.find(KEY,i)
        if i<0:
            break
        j=i+len(KEY)
        if j<len(js) and js[j] in (chr(34),chr(39),chr(96)):
            q=js[j]; k=j+1; buf=[]
            while k<len(js) and js[k]!=q:
                buf.append(js[k]); k+=1
            val=''.join(buf).replace(chr(36)+'{',' ')
            for t in val.split():
                t=t.strip().strip('{}')
                if t and not t.startswith(chr(36)):
                    out.add(t)
            i=k
        else:
            i=j
    return out
appcss=rd('app-v15/assets/index-CyUW4Okg.css')
own=[rd('src/notify.css'),rd('src/pc.css'),rd('src/safearea.css'),rd('src/dark.css')]
avail=set(); dark=set()
for css in [appcss]+own:
    for rule in css.split('}'):
        if '{' not in rule:
            continue
        sel=rule.split('{')[0]
        for s in sel.split(','):
            s=s.strip()
            t=tokens(s)
            avail |= t
            if '.dark' in s:
                dark |= t
used=set()
for f in ['dist/assets/app.js','dist/assets/notify.js','dist/assets/site.js']:
    used |= used_classes(rd(f))
PREFIX=('bg-','text-','border-','fill-','stroke-','ring-','divide-','from-','to-','via-','outline-','shadow-','placeholder','decoration-','accent-','caret-')
gaps=sorted(t for t in used if t in avail and t not in dark and t.startswith(PREFIX))
print('产物用到类',len(used),'| 可用类',len(avail),'| 暗色已覆盖',len(dark))
print('色彩类暗色缺口:',len(gaps))
for g in gaps:
    print('  ',g)
print()
print('提示：border-2 / border-dashed / text-center / text-white / shadow-* 等属于布局类，' )
print('      在深色下无需覆盖；真正需要补的是带颜色语义的 bg-/text-/border- 色值类。')