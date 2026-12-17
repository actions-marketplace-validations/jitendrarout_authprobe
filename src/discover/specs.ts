import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import type { Endpoint } from '../types.js';
import { endpointsFromOpenApi } from '../openapi.js';
import { joinPaths, normalizePath } from './paths.js';

export type SpecKind = 'openapi' | 'postman';
export interface LoadedSpec { file: string; kind: SpecKind; endpoints: Endpoint[] }

/** Cheap look at the first bytes of a .json/.yaml file to decide whether it is an API description. */
export function sniffSpec(head: string, ext: string): SpecKind | null {
  if (ext === 'json') {
    if (/"(openapi|swagger)"\s*:\s*"/.test(head)) return 'openapi';
    if (/getpostman\.com\/json\/collection|"_postman_id"/.test(head)) return 'postman';
    return null;
  }
  if (/^\s*(openapi|swagger)\s*:\s*['"]?\d/m.test(head)) return 'openapi';
  return null;
}

function findLine(text: string, key: string): number {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^\\s*["']?${esc}["']?\\s*:`);
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) if (re.test(lines[i])) return i + 1;
  return 1;
}

function specPrefix(doc: any, baseUrlPath: string): string {
  let p = '';
  if (typeof doc.basePath === 'string') p = doc.basePath;
  else if (Array.isArray(doc.servers) && typeof doc.servers[0]?.url === 'string') {
    const u: string = doc.servers[0].url;
    if (u.includes('{')) return '';
    try { p = u.startsWith('/') ? u : new URL(u).pathname; } catch { p = ''; }
  }
  p = (normalizePath(p) ?? '').replace(/^\/$/, '');
  if (!p) return '';
  const base = baseUrlPath.replace(/\/+$/, '');
  return base === p || base.endsWith(p) ? '' : p; // base URL already carries the prefix
}

function fromOpenApi(doc: any, text: string, file: string, baseUrlPath: string): Endpoint[] {
  const prefix = specPrefix(doc, baseUrlPath);
  return endpointsFromOpenApi(doc).flatMap((e) => {
    const path = joinPaths(prefix, e.path) ?? e.path;
    const line = findLine(text, e.path);
    return [{ ...e, path, requestPath: joinPaths(prefix, e.requestPath) ?? e.requestPath, sources: ['spec'], refs: [{ source: 'spec', file, line, confidence: 'high' }], location: { file, line }, confidence: 'high' as const }];
  });
}

function fromPostman(doc: any, text: string, file: string): Endpoint[] {
  const out: Endpoint[] = [];
  const walk = (items: any[]) => {
    for (const it of items ?? []) {
      if (Array.isArray(it.item)) { walk(it.item); continue; }
      const req = it.request; if (!req) continue;
      const url = req.url;
      let raw = typeof url === 'string' ? url : Array.isArray(url?.path) ? '/' + url.path.map((s: any) => (typeof s === 'string' ? s : s.value)).join('/') : String(url?.raw ?? '');
      raw = raw.replace(/^\s*(?:https?:\/\/[^/]+|\{\{\w+\}\})/, '');
      const path = normalizePath(raw);
      if (!path) continue;
      const method = String(typeof req === 'string' ? 'GET' : req.method ?? 'GET').toUpperCase();
      const line = findLine(text, it.name ?? '') || 1;
      let requestBody: Endpoint['requestBody'];
      if (typeof req === 'object' && req.body?.mode === 'raw' && typeof req.body.raw === 'string' && req.body.raw.trim() && !/\{\{/.test(req.body.raw)) {
        const lang = req.body.options?.raw?.language; try { JSON.parse(req.body.raw); requestBody = { contentType: 'application/json', data: req.body.raw }; } catch { if (lang === 'text') requestBody = { contentType: 'text/plain', data: req.body.raw }; }
      }
      out.push({ method, path, requestPath: path.replace(/\{[^}]+\}/g, '1'), ...(requestBody ? { requestBody } : {}), public: false, scopes: [], sources: ['postman'], refs: [{ source: 'postman', file, line, confidence: 'high' }], location: { file, line }, confidence: 'high' });
    }
  };
  walk(doc.item);
  return out;
}

export function loadSpecFile(abs: string, rel: string, kindHint: SpecKind | null, baseUrlPath = ''): LoadedSpec {
  const text = readFileSync(abs, 'utf8');
  const isJson = /\.json$/i.test(abs);
  const doc = isJson ? JSON.parse(text) : parseYaml(text);
  if (!doc || typeof doc !== 'object') throw new Error('not an object');
  const kind: SpecKind = kindHint ?? (doc.item || doc.info?._postman_id ? 'postman' : 'openapi');
  if (kind === 'openapi' && !(doc.paths && typeof doc.paths === 'object')) throw new Error('no "paths" object');
  return { file: rel, kind, endpoints: kind === 'postman' ? fromPostman(doc, text, rel) : fromOpenApi(doc, text, rel, baseUrlPath) };
}
