import { cp, mkdir, writeFile } from 'node:fs/promises';

const output = 'dist';
const siteFiles = ['index.html', 'cards-preview.html', 'assets', 'content', 'locales', 'src', 'styles'];

await mkdir(output, { recursive: true });
await Promise.all(siteFiles.map(path => cp(path, `${output}/${path}`, { recursive: true })));
await writeFile(`${output}/_routes.json`, JSON.stringify({
  version: 1,
  include: ['/api/telegram-menu'],
  exclude: []
}));
