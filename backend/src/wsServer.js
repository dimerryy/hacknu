'use strict';

const WebSocket = require('ws');

let wss = null;

// Cache latest processed payload per loco — sent to new clients on connect
const latestPerLoco = new Map(); // locoId → ProcessedTelemetry

function initWsServer(httpServer) {
  wss = new WebSocket.Server({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws, req) => {
    console.log(`[WS] Client connected from ${req.socket.remoteAddress}`);

    // Immediately push the current state of every known loco
    for (const [locoId, payload] of latestPerLoco) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'telemetry.processed', locoId, payload }));
      }
    }

    ws.on('close', () => console.log('[WS] Client disconnected'));
    ws.on('error', (err) => console.error('[WS] Client error:', err.message));
  });

  console.log('[WS] Server ready on /ws');
  return wss;
}

function broadcast(obj) {
  if (!wss) return;
  const data = JSON.stringify(obj);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(data);
  }
}

function broadcastProcessed(locoId, processed) {
  latestPerLoco.set(locoId, processed);
  broadcast({ type: 'telemetry.processed', locoId, payload: processed });
}

function broadcastStatus(status) {
  broadcast({ type: 'backend.status', payload: status });
}

function getClientCount() {
  return wss ? wss.clients.size : 0;
}

/** Returns a plain object with latest ProcessedTelemetry per locoId */
function getLatestAll() {
  const out = {};
  for (const [id, p] of latestPerLoco) out[id] = p;
  return out;
}

module.exports = { initWsServer, broadcastProcessed, broadcastStatus, getClientCount, getLatestAll };
