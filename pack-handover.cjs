/* Bundle with a restrictive content policy. Run in the project directory. */
'use strict';
const { readFileSync, writeFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const hash = text => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'";
const out = process.argv[2];
if (!out || process.argv.length !== 3) throw new Error('Pass an unused target filename');
let page = read('handover.html');
function put(tag, replacement) {
  if (page.split(tag).length !== 2) throw new Error('Unexpected document structure');
  page = page.replace(tag, () => replacement);
}
const scripts = [];
for (const name of ['check.js', 'handover-data.js', 'handover.js']) {
  const code = read(name);
  if (/<\/script/i.test(code)) throw new Error('Unsafe inline script');
  put('<script src="' + name + '"></script>', '<script>' + code + '</script>');
  scripts.push(hash(code));
}
const css = read('handover.css');
if (/<\/style/i.test(css)) throw new Error('Unsafe inline style');
put('<link rel="stylesheet" href="handover.css">', '<style>' + css + '</style>');
put("script-src 'self'; style-src 'self';", "script-src " + scripts.join(' ') + "; style-src " + hash(css) + ";");
writeFileSync(out, page, {flag:'wx', mode:0o600});
