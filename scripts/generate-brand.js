'use strict';
// Rebuild the portrait and Android launcher artwork from the Durjoy sheet.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
for (const script of ['generate-portrait.ps1', 'generate-launcher.ps1']) {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, script)], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
