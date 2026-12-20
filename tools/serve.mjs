// Servidor local para probar dist/ como en Vercel: /en/ sirve en/index.html, /en redirige a /en/
// y cualquier ruta inexistente responde 404.html con estado 404. Uso: node tools/serve.mjs [puerto]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.argv[2]) || 8000;
const TYPES = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
    '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml'
};

function send(res, status, file) {
    if (!fs.existsSync(file)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('404');
    }
    res.writeHead(status, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const rel = decodeURIComponent(url.pathname);
    const file = path.join(dist, rel);
    if (!file.startsWith(dist)) return send(res, 404, path.join(dist, '404.html'));
    let stat = null;
    try { stat = fs.statSync(file); } catch (e) {}
    if (stat && stat.isDirectory()) {
        if (!rel.endsWith('/')) {
            res.writeHead(308, { Location: rel + '/' + url.search });
            return res.end();
        }
        const index = path.join(file, 'index.html');
        if (fs.existsSync(index)) return send(res, 200, index);
    } else if (stat) {
        return send(res, 200, file);
    }
    send(res, 404, path.join(dist, '404.html'));
}).listen(port, () => console.log(`http://localhost:${port}/`));
