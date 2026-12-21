s=open('/workspace/dist/assets/app.js',encoding='utf-8').read()
i=s.find('function bn(')
print('=== bn (Modal) ===')
print(s[i:i+1600] if i>=0 else 'NOT FOUND')