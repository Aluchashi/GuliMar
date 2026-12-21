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
for (const file of ['style.css', 'style-refinements.css', 'style-menu.css', 'js', 'fonts', 'character', 'shared', 'maps', 'client', 'config.js', 'config.json']) copy(file);
for (const file of ['assets', 'manifest.webmanifest', 'manifest.json', 'icons']) {
  if (fs.existsSync(path.join(root, file))) copy(file);
}
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!html.includes('</body>')) throw new Error('Missing closing body tag');
html = html.replace('</body>', '  <script src="native-back.js"></script>\n</body>');
html = html.replace('scripts/collision-loader.js', 'collision-loader.js');
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.copyFileSync(path.join(root, 'scripts', 'native-back.js'), path.join(out, 'native-back.js'));
fs.copyFileSync(path.join(root, 'scripts', 'collision-loader.js'), path.join(out, 'collision-loader.js'));
const webOrigin = process.env.GULIMAR_WEB_ORIGIN || 'https://YOUR-VERCEL-DOMAIN';
if (!/^https:\/\/[^/]+$/.test(webOrigin)) throw new Error('GULIMAR_WEB_ORIGIN must be an HTTPS origin');
const configPath = path.join(out, 'config.js');
const configSource = fs.readFileSync(configPath, 'utf8');
fs.writeFileSync(configPath, configSource.replace("CONFIG_URL='./config.json'", "CONFIG_URL="+JSON.stringify(webOrigin+'/config.json')));
console.log('Web bundle copied to www/');
