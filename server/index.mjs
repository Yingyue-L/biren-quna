import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');

const PORT = Number(process.env.PORT || 3888);
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(ROOMS_FILE)) {
    fs.writeFileSync(ROOMS_FILE, '{}', 'utf-8');
  }
}

function loadRooms() {
  ensureStorage();
  try {
    const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveRooms(rooms) {
  ensureStorage();
  const tmpFile = `${ROOMS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(rooms, null, 2), 'utf-8');
  fs.renameSync(tmpFile, ROOMS_FILE);
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 1024 * 512) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

async function handleAIChatProxy(req, res) {
  const apiKey = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    sendJson(res, 400, {
      error: '服务端未配置 LLM_API_KEY。请在页面右上角「AI 设置」中填入你自己的 API Key，或直接使用内置反网红精选库。',
    });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err.message });
    return;
  }

  const systemPrompt = String(body.systemPrompt || '');
  const userPrompt = String(body.userPrompt || '');
  const enableGoogleSearch = Boolean(body.enableGoogleSearch);
  const provider = process.env.LLM_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : 'openai_compat');

  try {
    if (provider === 'gemini') {
      const model = process.env.LLM_MODEL || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const payload = {
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.5 },
      };
      if (enableGoogleSearch) {
        payload.tools = [{ google_search: {} }];
      }
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!upstream.ok) {
        sendJson(res, 502, { error: `Gemini 上游报错 (${upstream.status})` });
        return;
      }
      const data = await upstream.json();
      const cand = data?.candidates?.[0];
      const content = cand?.content?.parts?.[0]?.text || '';
      const groundingSources = (cand?.groundingMetadata?.groundingChunks || [])
        .map((c) => ({ title: String(c?.web?.title || '网页来源'), url: String(c?.web?.uri || '') }))
        .filter((s) => Boolean(s.url));
      sendJson(res, 200, { content, groundingSources });
      return;
    }

    const baseUrl = (process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
    const model = process.env.LLM_MODEL || 'deepseek-chat';
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.5,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!upstream.ok) {
      sendJson(res, 502, { error: `LLM 上游报错 (${upstream.status})` });
      return;
    }
    const data = await upstream.json();
    const content = data?.choices?.[0]?.message?.content || '';
    sendJson(res, 200, { content });
  } catch (err) {
    sendJson(res, 502, { error: `AI 代理请求失败: ${err.message}` });
  }
}

async function handleWebSearchProxy(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err.message });
    return;
  }

  const provider = String(body.provider || process.env.SEARCH_PROVIDER || 'none');
  const apiKey = String(body.apiKey || process.env.SEARCH_API_KEY || '').trim();
  const query = String(body.query || '').trim();

  if (!query || !apiKey || (provider !== 'bocha' && provider !== 'tavily')) {
    sendJson(res, 400, { error: '未配置有效的联网搜索 Key（博查或 Tavily）' });
    return;
  }

  try {
    if (provider === 'bocha') {
      const upstream = await fetch('https://api.bochaai.com/v1/web-search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          query,
          freshness: 'noLimit',
          summary: true,
          count: 6,
        }),
      });
      if (!upstream.ok) {
        sendJson(res, 502, { error: `博查搜索接口返回 ${upstream.status}` });
        return;
      }
      const data = await upstream.json();
      const results = (data?.data?.webPages?.value || []).map((r) => ({
        title: String(r.name || '网页结果'),
        url: String(r.url || ''),
        snippet: String(r.summary || r.snippet || '').slice(0, 360),
      }));
      sendJson(res, 200, { results });
      return;
    }

    const upstream = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: 'basic',
        max_results: 6,
      }),
    });
    if (!upstream.ok) {
      sendJson(res, 502, { error: `Tavily 搜索接口返回 ${upstream.status}` });
      return;
    }
    const data = await upstream.json();
    const results = (data?.results || []).map((r) => ({
      title: String(r.title || '搜索结果'),
      url: String(r.url || ''),
      snippet: String(r.content || '').slice(0, 360),
    }));
    sendJson(res, 200, { results });
  } catch (err) {
    sendJson(res, 502, { error: `搜索代理异常: ${err.message}` });
  }
}

function serveStaticFile(reqPath, res) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('OffPeak API server is running. Build frontend with `npm run build` or run `npm run dev`.');
    return;
  }

  let safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '') {
    safePath = 'index.html';
  }
  let target = path.join(DIST_DIR, safePath);
  if (!target.startsWith(DIST_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(target).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400',
  });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  // Health check
  if (pathname === '/api/health' && req.method === 'GET') {
    const rooms = loadRooms();
    sendJson(res, 200, {
      ok: true,
      service: 'biren-quna',
      roomCount: Object.keys(rooms).length,
      serverAIReady: Boolean(process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY),
      serverSearchReady: Boolean(process.env.SEARCH_API_KEY),
    });
    return;
  }

  // Create voting room
  if (pathname === '/api/rooms' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const id =
        typeof body.id === 'string' && /^[a-zA-Z0-9_-]{4,24}$/.test(body.id)
          ? body.id
          : `r${Math.random().toString(36).slice(2, 8)}`;

      const room = {
        id,
        title: String(body.title || '避人出行投票').slice(0, 80),
        creatorName: String(body.creatorName || '发起人').slice(0, 32),
        createdAt: body.createdAt || new Date().toISOString(),
        filters: body.filters || {},
        candidates: Array.isArray(body.candidates) ? body.candidates.slice(0, 6) : [],
        votes: Array.isArray(body.votes) ? body.votes : [],
        syncMode: 'server',
      };

      const rooms = loadRooms();
      rooms[id] = room;
      saveRooms(rooms);
      sendJson(res, 201, room);
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // Get single room
  const roomMatch = pathname.match(/^\/api\/rooms\/([a-zA-Z0-9_-]+)$/);
  if (roomMatch && req.method === 'GET') {
    const rooms = loadRooms();
    const room = rooms[roomMatch[1]];
    if (!room) {
      sendJson(res, 404, { error: '未找到该投票房间，可能已过期或链接有误' });
      return;
    }
    sendJson(res, 200, room);
    return;
  }

  // Vote in room
  const voteMatch = pathname.match(/^\/api\/rooms\/([a-zA-Z0-9_-]+)\/vote$/);
  if (voteMatch && req.method === 'POST') {
    try {
      const rooms = loadRooms();
      const room = rooms[voteMatch[1]];
      if (!room) {
        sendJson(res, 404, { error: '未找到该投票房间' });
        return;
      }
      const body = await readJsonBody(req);
      const voterName = String(body.voterName || '同行伙伴').trim().slice(0, 24);
      const destinationId = String(body.destinationId || '').trim();
      const choice = ['go', 'maybe', 'pass'].includes(body.choice) ? body.choice : 'maybe';
      const comment = String(body.comment || '').trim().slice(0, 140);

      if (!destinationId) {
        sendJson(res, 400, { error: '缺少 destinationId' });
        return;
      }

      const nextVote = {
        id: `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        voterName,
        destinationId,
        choice,
        comment,
        createdAt: new Date().toISOString(),
      };

      room.votes = (room.votes || []).filter(
        (v) => !(v.voterName === voterName && v.destinationId === destinationId)
      );
      room.votes.push(nextVote);
      rooms[room.id] = room;
      saveRooms(rooms);
      sendJson(res, 200, room);
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // Optional AI & live search proxies
  if (pathname === '/api/ai/chat' && req.method === 'POST') {
    await handleAIChatProxy(req, res);
    return;
  }
  if (pathname === '/api/search' && req.method === 'POST') {
    await handleWebSearchProxy(req, res);
    return;
  }

  // Serve built SPA
  serveStaticFile(pathname, res);
});

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const item of list || []) {
      if (item.family === 'IPv4' && !item.internal) {
        ips.push(item.address);
      }
    }
  }
  return ips;
}

server.listen(PORT, HOST, () => {
  const lan = getLanAddresses();
  console.log(`\n🌿 避人去哪 OffPeak 服务已启动:`);
  console.log(`   本机访问: http://127.0.0.1:${PORT}`);
  if (lan.length > 0) {
    console.log(`   同WiFi手机访问: http://${lan[0]}:${PORT}`);
  }
  console.log(`   房间数据持久化: ${ROOMS_FILE}\n`);
});
