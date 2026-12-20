'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'www');
fs.mkdirSync(out, { recursive: true });

// Copy only runtime files. Development screenshots and tool directories stay out.
function copy(relative) {
  const source = path.join(root, relative);
  const destination = path.join(out, relative);
  const stat = fs.statSync(source);
  if (stat.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const entry of fs.readdirSync(source)) copy(path.join(relative, entry));
  } else {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
  }
}
for (const file of ['style.css', 'style-refinements.css', 'style-menu.css', 'js', 'fonts', 'character']) copy(file);
for (const file of ['assets', 'manifest.webmanifest', 'manifest.json', 'icons']) {
  if (fs.existsSync(path.join(root, file))) copy(file);
}
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!html.includes('</body>')) throw new Error('Missing closing body tag');
html = html.replace('</body>', '  <script src="native-back.js"></script>\n</body>');
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.copyFileSync(path.join(root, 'scripts', 'native-back.js'), path.join(out, 'native-back.js'));
console.log('Web bundle copied to www/');
