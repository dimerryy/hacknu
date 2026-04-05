'use strict';

const WebSocket = require('ws');
const { evaluateTelemetry } = require('./thresholds');
const { calculateHealthIndex } = require('./healthIndex');
const { saveTelemetry } = require('./db');
const { broadcastProcessed, broadcastStatus } = require('./wsServer');
const { getFleet } = require('./fleet');

const RECONNECT_INITIAL_MS = 1000;
const RECONNECT_MAX_MS     = 16000;
const EMA_ALPHA            = 0.3;

// Per-locomotive connection state
// Map<locoId, { entry, ws, emaState, stats, reconnectDelay }>
const locoConnections = new Map();

const globalStats = {
  received:       0,
  processed:      0,
  errors:         0,
  lastReceivedAt: null,
};

// ── helpers ────────────────────────────────────────────────────────────────────
function smooth(emaState, key, value) {
  if (typeof value !== 'number') return value;
  if (emaState[key] === undefined) { emaState[key] = value; return value; }
  emaState[key] = EMA_ALPHA * value + (1 - EMA_ALPHA) * emaState[key];
  return +emaState[key].toFixed(4);
}

function smoothTelemetry(emaState, telemetry) {
  const out = {};
  for (const [k, v] of Object.entries(telemetry)) {
    out[k] = (Array.isArray(v) || typeof v === 'boolean') ? v : smooth(emaState, k, v);
  }
  return out;
}

// ── per-loco message handler ───────────────────────────────────────────────────
function processMessage(locoState, raw) {
  if (raw.type !== 'telemetry.raw') return;
  const payload = raw.payload;
  if (!payload?.telemetry) return;

  locoState.stats.received++;
  locoState.stats.lastReceivedAt = new Date().toISOString();
  globalStats.received++;
  globalStats.lastReceivedAt = locoState.stats.lastReceivedAt;

  const { telemetry, routeContext } = payload;
  // Fleet registry is the authority on loco type (not the simulator)
  const locoType = locoState.entry.type;

  const smoothed    = smoothTelemetry(locoState.emaState, telemetry);
  const { alerts, factors } = evaluateTelemetry(smoothed, locoType, routeContext);
  const healthIndex = calculateHealthIndex(factors, alerts);

  const processed = {
    ...payload,
    locomotiveId:   locoState.entry.id,
    locomotiveType: locoType,
    telemetry:      smoothed,
    alerts,
    healthIndex,
  };

  try {
    saveTelemetry(processed);
  } catch (err) {
    console.error(`[Ingest:${locoState.entry.id}] DB error:`, err.message);
  }

  broadcastProcessed(locoState.entry.id, processed);

  locoState.stats.processed++;
  globalStats.processed++;
}

// ── per-loco WebSocket connection ──────────────────────────────────────────────
function connectLoco(locoState) {
  if (locoState.ws) { locoState.ws.terminate(); locoState.ws = null; }

  const { id, wsUrl } = locoState.entry;
  console.log(`[Ingest:${id}] Connecting to ${wsUrl}…`);

  const ws = new WebSocket(wsUrl);
  locoState.ws = ws;

  ws.on('open', () => {
    locoState.reconnectDelay = RECONNECT_INITIAL_MS;
    locoState.stats.connectionStatus = 'connected';
    console.log(`[Ingest:${id}] Connected`);
    broadcastStatus({ locoId: id, connected: true });
  });

  ws.on('message', (data) => {
    try {
      processMessage(locoState, JSON.parse(data.toString()));
    } catch (err) {
      locoState.stats.errors++;
      globalStats.errors++;
      console.error(`[Ingest:${id}] Parse error:`, err.message);
    }
  });

  ws.on('close', () => {
    locoState.stats.connectionStatus = 'reconnecting';
    console.warn(`[Ingest:${id}] Disconnected. Retry in ${locoState.reconnectDelay}ms…`);
    broadcastStatus({ locoId: id, connected: false });
    setTimeout(() => connectLoco(locoState), locoState.reconnectDelay);
    locoState.reconnectDelay = Math.min(locoState.reconnectDelay * 2, RECONNECT_MAX_MS);
  });

  ws.on('error', (err) => {
    locoState.stats.errors++;
    console.error(`[Ingest:${id}] WS error:`, err.message);
  });
}

// ── public API ─────────────────────────────────────────────────────────────────
function startIngest() {
  const fleet = getFleet();
  console.log(`[Ingest] Starting ingest for ${fleet.length} locomotives`);

  for (const entry of fleet) {
    const locoState = {
      entry,
      ws:             null,
      emaState:       {},
      reconnectDelay: RECONNECT_INITIAL_MS,
      stats: {
        received:         0,
        processed:        0,
        errors:           0,
        lastReceivedAt:   null,
        connectionStatus: 'disconnected',
      },
    };
    locoConnections.set(entry.id, locoState);
    connectLoco(locoState);
  }
}

function getStats() {
  const perLoco = {};
  for (const [id, s] of locoConnections) perLoco[id] = { ...s.stats };
  const connectedCount = [...locoConnections.values()]
    .filter(s => s.stats.connectionStatus === 'connected').length;
  return {
    ...globalStats,
    connectedLocos: connectedCount,
    totalLocos:     locoConnections.size,
    perLoco,
  };
}

function getConnectionStatus() {
  const out = {};
  for (const [id, s] of locoConnections) out[id] = s.stats.connectionStatus;
  return out;
}

module.exports = { startIngest, getStats, getConnectionStatus };
