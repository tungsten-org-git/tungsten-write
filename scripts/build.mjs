#!/usr/bin/env node
// Build Version B and keep the named single-file copy in sync.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-single.mjs')], { cwd: root, stdio: 'inherit' });
const source = path.join(root, 'version-b', 'index.html');
const target = path.join(root, 'version-b', 'tungsten-write.html');
fs.copyFileSync(source, target);
const sizeKb = (fs.statSync(target).size / 1024).toFixed(1);
console.log(`Copied version-b/tungsten-write.html (${sizeKb} KB)`);
if (fs.statSync(target).size > 500 * 1024) {
  console.error('Version B is over the 500 KB budget.');
  process.exit(1);
}
