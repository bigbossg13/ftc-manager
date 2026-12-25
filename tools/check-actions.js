#!/usr/bin/env node
/* Checks the UI's click actions (the `act` table in js/ui/main.js) against every screen in js/ui:
   - no action name is defined twice (the later one silently wins), and
   - every data-a="..." name used by a button has a handler.
   Usage: node tools/check-actions.js */
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'js', 'ui');
const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
const src = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');

const lines = main.split('\n');
const start = lines.findIndex((l) => /^ {2}const act = \{/.test(l));
const end = lines.findIndex((l, i) => i > start && /^ {2}\};/.test(l));
if (start < 0 || end < 0) { console.error('Could not find the act table in js/ui/main.js'); process.exit(1); }

const defined = {};
for (let i = start + 1; i < end; i++) {
  const m = lines[i].match(/^ {4}([A-Za-z_$][\w$]*)\s*(?:\(|:)/);
  if (m) (defined[m[1]] = defined[m[1]] || []).push(i + 1);
}
const dupes = Object.keys(defined).filter((k) => defined[k].length > 1);

// Names passed to btn(label, 'name', ...), seg('name', ...) and literal data-a="name".
const used = new Set();
for (const re of [/\bbtn\([^,]+,\s*'([\w$]+)'/g, /\bseg\('([\w$]+)'/g, /data-a="([\w$]+)"/g]) {
  let m;
  while ((m = re.exec(src))) used.add(m[1]);
}
const missing = [...used].filter((k) => !defined[k]);

dupes.forEach((k) => console.error('Action "' + k + '" is defined more than once, on lines ' + defined[k].join(', ') + ' of js/ui/main.js.'));
missing.forEach((k) => console.error('Action "' + k + '" is used by a button but has no handler.'));
if (dupes.length || missing.length) process.exit(1);
console.log('Actions OK: ' + Object.keys(defined).length + ' handlers, ' + used.size + ' used.');
