import fs from 'fs';
const c = fs.readFileSync('/workspace/tools/css-classes-v15.txt','utf8').split('\n');
const show = (re) => console.log(re + ' -> ' + (c.filter((x) => new RegExp(re).test(x)).join(' ') || '(none)'));
show('^z-\\[');
show('^max-w');
show('^pt-');
show('^self-');
show('tracking');
show('^mt-1[0-9]');
show('^mx-auto');

