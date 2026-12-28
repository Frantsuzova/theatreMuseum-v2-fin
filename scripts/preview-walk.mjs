import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = mkdtempSync(join(tmpdir(), 'museum-demo-'));
const prepare = fileURLToPath(new URL('./prepare-pages.mjs', import.meta.url));
execFileSync(process.execPath, [prepare, output], { env: { ...process.env, YANDEX_MAPS_API_KEY: '' } });
const index = join(output, 'index.html');
const demo = readFileSync(new URL('./walk-demo.html', import.meta.url), 'utf8');
const html = readFileSync(index, 'utf8');
writeFileSync(index, html.replace('<script src="./map.yandex.js', match => demo + match));

const port = process.argv[2] || '4177';
const server = spawn('python3', ['-u', '-m', 'http.server', port, '--bind', '127.0.0.1', '--directory', output], { stdio: 'inherit' });
server.on('exit', code => { process.exitCode = code ?? 0; });
process.on('SIGTERM', () => server.kill());
