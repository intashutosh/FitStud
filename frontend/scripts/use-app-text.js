// Swaps Text / TextInput imports from 'react-native' to '@/components/app-text'.
const fs = require('fs');
const path = require('path');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

let changed = 0;
for (const file of walk(path.join(__dirname, '..', 'src'))) {
  if (!file.endsWith('.tsx') || file.endsWith('app-text.tsx')) continue;
  let src = fs.readFileSync(file, 'utf8');
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const re = /import\s*\{([^}]*)\}\s*from\s*'react-native';?/;
  const m = src.match(re);
  if (!m) continue;

  const names = m[1].split(',').map((s) => s.trim()).filter(Boolean);
  const moved = names.filter((n) => n === 'Text' || n === 'TextInput');
  if (!moved.length) continue;
  const keep = names.filter((n) => !moved.includes(n));

  const rn = keep.length
    ? `import {${eol}  ${keep.join(`,${eol}  `)},${eol}} from 'react-native';`
    : '';
  const app = `import { ${moved.join(', ')} } from '@/components/app-text';`;
  src = src.replace(re, [rn, app].filter(Boolean).join(eol));
  fs.writeFileSync(file, src);
  changed++;
  console.log('updated', path.relative(process.cwd(), file));
}
console.log(`Done. ${changed} files updated.`);