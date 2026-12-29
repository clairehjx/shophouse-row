// The built game with the real server code, on a throwaway database in memory: npm run dev:cloud
// Every code is the player's id, for example chloe / chloe. Nothing is kept.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { memoryDb } from './memory-db.mjs';
import { loginWith } from '../api/login.js';
import { rpcWith } from '../api/rpc.js';

process.env.JWT_SECRET ||= 'only-for-this-computer';
const port = Number(process.env.PORT || 4173), { sql } = await memoryDb();
const routes = { '/api/login': loginWith(() => sql), '/api/rpc': rpcWith(() => sql) };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  res.status = (n) => { res.statusCode = n; return res; };
  res.json = (x) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(x)); };
  if (routes[path]) return routes[path](req, res);
  try {
    const file = await readFile(new URL(`../dist${path === '/' ? '/index.html' : path}`, import.meta.url));
    res.setHeader('Content-Type', TYPES[extname(path)] || 'text/html'); res.end(file);
  } catch { res.status(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Shophouse Row on http://localhost:${port}`));
