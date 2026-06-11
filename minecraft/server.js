'use strict';
// MiniCraft local multiplayer server: serves the static game files over HTTP
// and relays player states / block edits over WebSocket on the same port.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');

const ROOT = __dirname;
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
};
const START_MONEY = 800;
const KILL_REWARD = 300;
const ARMOR_PRICE = 400;
const ARMOR_VALUE = 100;
const MULTIKILL_WINDOW_MS = 4000;
const PRICES = {
  ak: 2500,
  m4: 500,
  awp: 1200,
};

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });
let nextId = 1;
let nextDropId = 1;
const players = new Map(); // id -> { ws, state }
const edits = new Map();   // "x,y,z" -> block id (diff over the deterministic terrain)
const drops = new Map();   // dropId -> { x, y, z, kind }
const DAMAGE_BY_WEAPON = {
  ak: { body: 18, head: 45 },
  m4: { body: 16, head: 40 },
  deagle: { body: 35, head: 75 },
  awp: { body: 100, head: 150 },
};

function sanitizePlayerName(name, id) {
  const sanitized = String(name ?? '')
    .trim()
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .slice(0, 16);
  return sanitized || `Jogador ${id}`;
}

function broadcast(msg, exceptId) {
  const s = JSON.stringify(msg);
  for (const [id, p] of players) {
    if (id !== exceptId && p.ws.readyState === 1) p.ws.send(s);
  }
}

function getScoreBoard() {
  return [...players].map(([pid, p]) => ({
    id: pid,
    name: p.name || `Jogador ${pid}`,
    kills: p.kills || 0,
  }));
}

wss.on('connection', ws => {
  const id = nextId++;
  players.set(id, {
    ws,
    state: null,
    hp: 100,
    name: `Jogador ${id}`,
    money: START_MONEY,
    owned: new Set(['deagle']),
    kills: 0,
    armor: 0,
    spree: 0,
    multiKill: 0,
    lastKillTs: 0,
  });
  const player = players.get(id);
  console.log(`+ jogador ${id} entrou (${players.size} online)`);
  ws.send(JSON.stringify({
    type: 'init',
    id,
    money: player.money,
    owned: [...player.owned],
    armor: player.armor,
    players: [...players]
      .filter(([pid, p]) => pid !== id && p.state)
      .map(([pid, p]) => ({ id: pid, name: p.name || `Jogador ${pid}`, ...p.state })),
    edits: [...edits].map(([k, b]) => [...k.split(',').map(Number), b]),
    drops: [...drops].map(([dropId, drop]) => ({ dropId, ...drop })),
    board: getScoreBoard(),
  }));
  broadcast({ type: 'score', board: getScoreBoard() });

  ws.on('message', data => {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.type === 'hello') {
      const player = players.get(id);
      if (!player) return;
      player.name = sanitizePlayerName(m.name, id);
      broadcast({ type: 'hello', id, name: player.name }, id);
      broadcast({ type: 'score', board: getScoreBoard() });
    } else if (m.type === 'state') {
      const state = { x: +m.x, y: +m.y, z: +m.z, yaw: +m.yaw, pitch: +m.pitch };
      if (Object.values(state).some(Number.isNaN)) return;
      state.gun = !!m.gun;
      players.get(id).state = state;
      broadcast({ type: 'state', id, ...state }, id);
    } else if (m.type === 'edit') {
      const x = m.x | 0, y = m.y | 0, z = m.z | 0, b = m.b | 0;
      edits.set(`${x},${y},${z}`, b);
      broadcast({ type: 'edit', x, y, z, b }, id);
    } else if (m.type === 'shoot') {
      const weapon = typeof m.weapon === 'string' ? m.weapon : 'ak';
      broadcast({ type: 'shoot', id, px: +m.px, py: +m.py, pz: +m.pz, hit: m.hit ?? null, weapon }, id);
      const target = m.hit != null ? players.get(m.hit) : null;
      if (target) {
        const dmg = DAMAGE_BY_WEAPON[weapon] || DAMAGE_BY_WEAPON.ak;
        const dealt = m.part === 'head' ? dmg.head : dmg.body;
        const absorbed = Math.min(target.armor | 0, dealt);
        target.armor = (target.armor | 0) - absorbed;
        target.hp -= dealt - absorbed;
        target.ws.send(JSON.stringify({ type: 'armor', id: m.hit, armor: target.armor }));
        if (target.hp <= 0) {
          const killer = players.get(id);
          if (killer) {
            killer.kills += 1;
            killer.spree += 1;
            const sounds = [];
            const streakSound = {
              3: 'killing-spree',
              4: 'dominating',
              5: 'mega-kill',
              8: 'monster-kill',
              9: 'corsa',
            }[killer.spree];
            if (streakSound) sounds.push(streakSound);

            const now = Date.now();
            if (now - killer.lastKillTs <= MULTIKILL_WINDOW_MS) killer.multiKill += 1;
            else killer.multiKill = 1;
            killer.lastKillTs = now;

            const multiKillSound =
              killer.multiKill >= 5 ? 'rampage'
                : ({ 2: 'double-kill', 3: 'triple-kill' }[killer.multiKill]);
            if (multiKillSound) sounds.push(multiKillSound);

            if (sounds.length && killer.ws.readyState === 1) {
              killer.ws.send(JSON.stringify({ type: 'announce', sounds }));
            }
          }
          if (target.state) {
            const dropX = target.state.x;
            const dropY = target.state.y;
            const dropZ = target.state.z;
            const healDropId = nextDropId++;
            const healDrop = { x: dropX, y: dropY, z: dropZ, kind: 'heal' };
            drops.set(healDropId, healDrop);
            broadcast({ type: 'drop', dropId: healDropId, ...healDrop });

            const moneyDropId = nextDropId++;
            const moneyDrop = { x: dropX, y: dropY, z: dropZ, kind: 'money', amount: KILL_REWARD };
            drops.set(moneyDropId, moneyDrop);
            broadcast({ type: 'drop', dropId: moneyDropId, ...moneyDrop });
          }
          target.hp = 100;
          target.armor = 0;
          target.spree = 0;
          target.multiKill = 0;
          target.lastKillTs = 0;
          broadcast({ type: 'death', id: m.hit, by: id });
          broadcast({ type: 'score', board: getScoreBoard() });
        } else {
          broadcast({ type: 'health', id: m.hit, hp: target.hp });
        }
      }
    } else if (m.type === 'pickup') {
      const dropId = m.dropId | 0;
      const drop = drops.get(dropId);
      if (!drop) return;
      drops.delete(dropId);
      broadcast({ type: 'pickup', dropId, by: id });
      const picker = players.get(id);
      if (!picker) return;
      if (drop.kind === 'heal') {
        picker.hp = 100;
        broadcast({ type: 'health', id, hp: 100 });
      } else if (drop.kind === 'money') {
        picker.money += drop.amount | 0;
        picker.ws.send(JSON.stringify({ type: 'money', id, money: picker.money }));
      }
    } else if (m.type === 'buy') {
      const buyer = players.get(id);
      const weapon = typeof m.weapon === 'string' ? m.weapon : '';
      if (buyer && weapon === 'colete') {
        if (buyer.money < ARMOR_PRICE || buyer.armor >= ARMOR_VALUE) return;
        buyer.money -= ARMOR_PRICE;
        buyer.armor = ARMOR_VALUE;
        buyer.ws.send(JSON.stringify({ type: 'bought', weapon: 'colete', money: buyer.money }));
        buyer.ws.send(JSON.stringify({ type: 'armor', id, armor: buyer.armor }));
        return;
      }
      const price = PRICES[weapon];
      if (!buyer || !price || buyer.owned.has(weapon) || buyer.money < price) return;
      buyer.money -= price;
      buyer.owned.add(weapon);
      buyer.ws.send(JSON.stringify({ type: 'bought', weapon, money: buyer.money }));
    }
  });

  ws.on('close', () => {
    players.delete(id);
    broadcast({ type: 'leave', id });
    broadcast({ type: 'score', board: getScoreBoard() });
    console.log(`- jogador ${id} saiu (${players.size} online)`);
  });
});

const PORT = process.env.PORT || 8642;
server.listen(PORT, () => {
  console.log('MiniCraft multiplayer:');
  console.log(`  neste computador:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list) {
      if (n.family === 'IPv4' && !n.internal) {
        console.log(`  na rede local:     http://${n.address}:${PORT}`);
      }
    }
  }
});
