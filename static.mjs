import fs from 'node:fs';
fs.mkdirSync('dist/dashboard', { recursive: true });
fs.copyFileSync('dist/index.html', 'dist/dashboard/index.html');
