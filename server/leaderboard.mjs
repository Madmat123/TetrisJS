import http from 'node:http';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT || 3010);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_FILE = process.env.DATA_FILE || fileURLToPath(new URL('./scores.json', import.meta.url));

const TOP_N = 10;
const MAX_STORED = 100;
const MAX_NAME = 12;
const MAX_SCORE = 10_000_000;
const MAX_LINES = 100_000;
const MAX_LEVEL = 10_000;

function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
  return cleaned.length >= 1 ? cleaned : null;
}

function toInt(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const n = Math.floor(value);
  if (n < min || n > max) return null;
  return n;
}

function sanitizeEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const name = cleanName(entry.name);
  const score = toInt(entry.score, 1, MAX_SCORE);
  const lines = toInt(entry.lines, 0, MAX_LINES);
  const level = toInt(entry.level, 1, MAX_LEVEL);
  const date = typeof entry.date === 'string' && !Number.isNaN(Date.parse(entry.date))
    ? new Date(entry.date).toISOString()
    : new Date(0).toISOString();
  if (!name || score === null || lines === null || level === null) return null;
  return { name, score, lines, level, date };
}

function sortScores(list) {
  return [...list].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
}

function loadScores() {
  try {
    const parsed = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return sortScores(parsed.map(sanitizeEntry).filter(Boolean)).slice(0, MAX_STORED);
  } catch {
    return [];
  }
}

let scores = loadScores();

function saveScores() {
  try {
    mkdirSync(dirname(DATA_FILE), { recursive: true });
    const tmp = `${DATA_FILE}.tmp`;
    writeFileSync(tmp, JSON.stringify(scores, null, 2), { mode: 0o600 });
    renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('failed to persist leaderboard:', err.message);
  }
}

function publicEntry({ name, score, lines, level, date }) {
  return { name, score, lines, level, date };
}

function topList() {
  return scores.slice(0, TOP_N).map(publicEntry);
}

const hits = new Map();

function allow(ip, key, limit, windowMs = 60_000) {
  const now = Date.now();
  const mapKey = `${key}:${ip}`;
  const list = (hits.get(mapKey) || []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(mapKey, list);
    return false;
  }
  list.push(now);
  hits.set(mapKey, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    }
  }
  return true;
}

function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function readBody(req, limit = 2048) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        const err = new Error('Payload too large');
        err.status = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function clientIp(req) {
  const forwarded = typeof req.headers['x-forwarded-for'] === 'string'
    ? req.headers['x-forwarded-for'].split(',')[0].trim()
    : '';
  return forwarded || req.socket.remoteAddress || 'unknown';
}

async function handleSubmit(req, res) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch (err) {
    return send(res, err.status || 400, { error: 'Invalid request' });
  }
  if (!payload || typeof payload !== 'object') {
    return send(res, 400, { error: 'Invalid request' });
  }

  const name = cleanName(payload.name);
  const score = toInt(payload.score, 1, MAX_SCORE);
  const lines = toInt(payload.lines ?? 0, 0, MAX_LINES);
  const level = toInt(payload.level ?? 1, 1, MAX_LEVEL);
  if (!name || score === null || lines === null || level === null) {
    return send(res, 400, { error: 'Invalid score data' });
  }

  const entry = { name, score, lines, level, date: new Date().toISOString() };
  const combined = sortScores([...scores, entry]);
  const index = combined.indexOf(entry);
  if (index >= TOP_N) {
    return send(res, 200, { qualified: false, rank: null, scores: topList() });
  }

  scores = combined.slice(0, MAX_STORED);
  saveScores();
  return send(res, 200, { qualified: true, rank: index + 1, scores: topList() });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const ip = clientIp(req);

  if (req.method === 'GET' && url.pathname === '/api/leaderboard') {
    if (!allow(ip, 'get', 120)) return send(res, 429, { error: 'Too many requests' });
    return send(res, 200, { scores: topList() });
  }

  if (req.method === 'POST' && url.pathname === '/api/leaderboard') {
    if (!allow(ip, 'post', 30)) return send(res, 429, { error: 'Too many requests' });
    handleSubmit(req, res).catch((err) => {
      console.error('submit failed:', err.message);
      if (!res.headersSent) send(res, 500, { error: 'Server error' });
    });
    return;
  }

  return send(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`leaderboard API listening on http://${HOST}:${PORT} (data: ${DATA_FILE})`);
});
