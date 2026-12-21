'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const windows = process.platform === 'win32';
const result = spawnSync(windows ? 'cmd.exe' : './gradlew',
  windows ? ['/d', '/c', path.join(root, 'android', 'gradlew.bat'), 'assembleDebug'] : ['assembleDebug'],
  { cwd: path.join(root, 'android'), stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);
const source = path.join(root, 'android/app/build/outputs/apk/debug/app-debug.apk');
const target = path.join(root, 'build/GuliMar-debug.apk');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.copyFileSync(source, target);
const download = path.join(root, 'build/GuliMar.apk');
fs.copyFileSync(source, download);
console.log(`APK: ${target} (${fs.statSync(target).size} bytes)`);
console.log(`APK: ${download} (${fs.statSync(download).size} bytes)`);
