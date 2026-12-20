import io
p = '/workspace/tools/build.mjs'
lines = io.open(p, encoding='utf-8').read().split('\n')
out = []
for ln in lines:
    out.append(ln)
    if ln.strip() == 'out = out.slice(0, i) + p.replacement + out.slice(j + p.end.length);':
        out.append('    // keepEnd=true：保留结束标记（它是下一个分支的前缀，不能被替换吃掉）')
        out.append('    const tail = p.keepEnd ? out.slice(j) : out.slice(j + p.end.length);')
        out.append('    out = out.slice(0, i) + p.replacement + tail;')
    if ln.strip() == 'end: ' + chr(39) + '!O&&x==' + chr(34) + 'invites' + chr(34) + '?' + chr(39) + ',':
        out.append('    keepEnd: true,')
s = '\n'.join(out)
assert 'keepEnd: true' in s, 'keepEnd not added'
assert 'const tail = p.keepEnd' in s, 'tail not added'
io.open(p, 'w', encoding='utf-8').write(s)
print('build.mjs fixed')

