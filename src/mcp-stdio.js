#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { GM_PROMPT_TEXT, registerDndTools } from './mcpServer.js';

const BASE_URL = (process.env.DND_SERVER_URL || 'http://localhost:3000').replace(/\/+$/, '');
// Optional: ID of the adventure to lead, as shown in its play link (?a=...). Default is the first one.
const ADVENTURE = (process.env.DND_ADVENTURE || '').trim();
const GM_SECRET = (process.env.DND_GM_SECRET || '').trim();

async function apiRequest(path, { method = 'GET', body } = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (ADVENTURE) headers['X-Adventure'] = ADVENTURE;
  if (GM_SECRET) headers['Authorization'] = `Bearer ${GM_SECRET}`;

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    throw new Error(
      `Spielserver unter ${BASE_URL} nicht erreichbar (${err.message}). Bitte zuerst "npm start" ausführen.`
    );
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status} bei ${method} ${path}`);
  }
  return data;
}

const httpAdapter = {
  getGameState: () => apiRequest('/api/gm/state?compact=1'),
  lookUp: ({ query }) => apiRequest(`/api/gm/look-up?query=${encodeURIComponent(query)}`),
  waitForPlayers: ({ timeoutSeconds = 45, mode = 'actions' }) =>
    apiRequest('/api/gm/wait', {
      method: 'POST',
      body: { timeoutSeconds, mode, compact:true }
    }),
  prepareWorld: args => apiRequest('/api/gm/world', {method:'POST',body:args}),
  narrate: (args) => apiRequest('/api/gm/narrate', { method: 'POST', body: args }),
  answerQuestion: (args) => apiRequest('/api/gm/answer-question', { method: 'POST', body: args }),
  whisperPlayer: ({ playerId, text }) =>
    apiRequest('/api/gm/whisper', { method: 'POST', body: { playerId, text } }),
  requestRoll: (args) => apiRequest('/api/gm/request-roll', { method: 'POST', body: args }),
  updatePlayer: (args) => apiRequest('/api/gm/update-player', { method: 'POST', body: args }),
  awardXp: (args) => apiRequest('/api/gm/award-xp', { method: 'POST', body: args }),
  restParty: (args) => apiRequest('/api/gm/rest', { method: 'POST', body: args }),
  manageEnemies: (args) => apiRequest('/api/gm/enemy', { method: 'POST', body: args }),
  manageShop: (args) => apiRequest('/api/gm/shop', { method: 'POST', body: args }),
  recordChronicle: (args) => apiRequest('/api/gm/chronicle', { method: 'POST', body: args }),
  setCampaign: (args) => apiRequest('/api/gm/campaign', { method: 'POST', body: args }),
  resetGame: ({ keepHeroes = false } = {}) =>
    apiRequest('/api/gm/reset', { method: 'POST', body: { keepHeroes } })
};

async function main() {
  const server = new McpServer(
    { name: 'dnd-5e-gm-stdio', version: '4.0.0' },
    { capabilities: { tools: {}, prompts: {} }, instructions: GM_PROMPT_TEXT }
  );

  registerDndTools(server, httpAdapter);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[dnd-5e-mcp-stdio] Verbunden mit Spielserver: ${BASE_URL}`);
}

main().catch((err) => {
  console.error('[dnd-5e-mcp-stdio] Startfehler:', err);
  process.exit(1);
});
