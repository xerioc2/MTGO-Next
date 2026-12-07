// Select an immutable artifact for external QA without overwriting earlier milestone pointers.
import fs from 'node:fs';
export function qaPackage(defaultFile){const file=process.argv.find(a=>a.startsWith('--package-file='))?.slice(15)??defaultFile;return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));}
