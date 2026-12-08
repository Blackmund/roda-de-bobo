/**
 * Compressao dos arquivos do build no servidor local (rede local / npm start). A Vercel ja comprime sozinha.
 * Sem dependencia nova: comprime cada arquivo de dist uma vez (brotli ou gzip, conforme o Accept-Encoding),
 * guarda em memoria e serve com Content-Encoding. As rotas /api (inclusive o SSE) nao passam por aqui.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import type { Request, Response, NextFunction } from 'express';

const TYPES: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

export type Encoding = 'br' | 'gzip';

/** escolhe a codificacao pelo cabecalho (br antes de gzip; q=0 recusa) */
export function pickEncoding(acceptEncoding: string | undefined): Encoding | null {
  const list = String(acceptEncoding || '')
    .toLowerCase()
    .split(',')
    .map((s) => s.trim());
  const ok = (name: string) => list.some((item) => item.split(';')[0].trim() === name && !/;\s*q=0(\.0+)?\s*$/.test(item));
  if (ok('br')) return 'br';
  if (ok('gzip')) return 'gzip';
  return null;
}

export function compressBuffer(buf: Buffer, enc: Encoding): Buffer {
  return enc === 'br'
    ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } })
    : zlib.gzipSync(buf, { level: 9 });
}

export function staticCompression(distDir: string) {
  const root = path.resolve(distDir);
  const cache = new Map<string, { body: Buffer; modified: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api')) return next();
    const enc = pickEncoding(req.headers['accept-encoding'] as string | undefined);
    if (!enc) return next();
    // rotas do app (SPA) recebem o index.html
    let rel = decodeURIComponent(req.path);
    const ext0 = path.extname(rel);
    if (!ext0) rel = '/index.html';
    const ext = path.extname(rel);
    const type = TYPES[ext];
    if (!type) return next();
    const file = path.resolve(root, '.' + rel);
    if (!file.startsWith(root + path.sep)) return next();
    const key = `${enc}:${file}`;
    const immutable = rel.startsWith('/assets/');
    let entry = cache.get(key);
    try {
      const modified = immutable ? 0 : fs.statSync(file).mtimeMs;
      if (!entry || entry.modified !== modified) {
        const raw = fs.readFileSync(file);
        if (raw.length < 1024) return next();
        entry = { body: compressBuffer(raw, enc), modified };
        cache.set(key, entry);
      }
    } catch {
      return next();
    }
    const { body } = entry;
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Encoding', enc);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Length', String(body.length));
    // arquivos de /assets tem hash no nome: podem ficar em cache para sempre; o index.html nao
    res.setHeader('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
    if (req.method === 'HEAD') return res.end();
    res.end(body);
  };
}
