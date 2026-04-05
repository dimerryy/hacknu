require('dotenv').config();

const express = require('express');
const http    = require('http');
const path    = require('path');
const WebSocket = require('ws');

const app = express();
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json());

const PORT                  = parseInt(process.env.PORT                  || '8080', 10);
const LOCO_TYPE             = process.env.LOCO_TYPE                      || 'TE33A';
const LOCO_ID               = process.env.LOCO_ID                        || (LOCO_TYPE === 'KZ8A' ? 'KZ8A-001' : 'TE33A-017');
const START_LAT             = parseFloat(process.env.START_LAT           || '51.1694');
const START_LNG             = parseFloat(process.env.START_LNG           || '71.4491');
const ROUTE_SEGMENT_ID      = process.env.ROUTE_SEGMENT_ID               || 'SEG-102';
const TRACK_SPEED_LIMIT_KPH = parseInt(process.env.TRACK_SPEED_LIMIT_KPH || '80', 10);
const MAX_HISTORY           = parseInt(process.env.MAX_HISTORY           || '1500', 10);

// ── helpers ────────────────────────────────────────────────────────────────────
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function rand(min, max)     { return Math.random() * (max - min) + min; }
function choose(arr)        { return arr[Math.floor(Math.random() * arr.length)]; }

/**
 * Homeostatic update — pulls v toward target with small noise.
 * Prevents random-walk drift into warning/critical territory in normal mode.
 */
function evolve(v, target, noise, min, max, pull = 0.12) {
  return clamp(v + pull * (target - v) + rand(-noise, noise), min, max);
}
function evolveArr(arr, targets, noise, min, max, pull = 0.12) {
  const getTarget = i => Array.isArray(targets) ? (targets[i] ?? targets[0]) : targets;
  return arr.map((v, i) => evolve(v, getTarget(i), noise, min, max, pull));
}

// ── healthy baselines ──────────────────────────────────────────────────────────
const HEALTHY_TE33A = {
  speedKph: 68,
  radarSpeedKph: 67.7,
  crankshaftRpm: 920,
  brakePipePressureAtm: 5.0,
  equalizingReservoirPressureAtm: 5.0,
  mainReservoirPressureAtm: 8.5,
  fuelLevelPercent: 42,
  fuelLevelLiters: 2688,
  fuelLevelBackupPercent: 41,
  fuelConsumptionLph: 630,
  waterInFuelDetected: false,
  fuelTempC: 28,
  oilTempC: 88,
  coolantTempInC: 78,
  coolantTempOutC: 84,
  cylinderExhaustTempsC: [415, 425, 418, 412, 420, 428, 416, 422, 414, 423, 419, 417],
  turbochargerTempC: 92,
  gearboxTempsC: [74, 76, 75, 73, 74, 75],
  oilPressureKgfCm2: 5.2,
  boostPressureAtm: 1.8,
  compressorDischargePressureAtm: 8.2,
};

const HEALTHY_KZ8A = {
  speedKph: 72,
  gpsSpeedKph: 71.6,
  tractionCurrentA: 1850,
  tractiveEffortKN: 300,
  brakePipePressureAtm: 5.0,
  brakePipePressurePointsAtm: [5.0, 4.97, 4.95, 4.93],
  brakeCylinderRodTravelMm: 18,
  emergencyBrakeHandleActive: false,
  tractionMotorWindingTempsC: [80, 82, 79, 83, 78, 81],
  igbtTempsC: [72, 74, 71, 73],
  axleBoxTempsC: [41, 42, 42, 41, 43, 42, 41, 42],
  catenaryVoltageKv: 25.0,
  tractionMotorCurrentsA: [1820, 1810, 1800, 1795, 1815, 1805],
  dcLinkVoltageV: 3200,
  insulationResistanceMohm: 2.8,
  energyConsumedKwh: 1482.6,
  energyRegeneratedKwh: 132.4,
  pantographHydraulicPressureAtm: 14.5,
  auxPneumaticPressureBar: 8.5,
};

// ── simulator state ────────────────────────────────────────────────────────────
const state = {
  mode: 'normal',
  locomotiveType: LOCO_TYPE,
  locomotiveId: LOCO_ID,
  routeSegmentId: ROUTE_SEGMENT_ID,
  trackSpeedLimitKph: TRACK_SPEED_LIMIT_KPH,
  controllerPosition: 3,
  brakeCommandActive: false,
  movementMode: 'traction',
  connectionStatus: 'online',
  packetSequence: 0,
  history: [],
  maxHistory: MAX_HISTORY,
  faultType: null,
  faultTick: 0,
  faultMeta: {},     // stores random indices for fault targets
  current: LOCO_TYPE === 'KZ8A' ? { ...HEALTHY_KZ8A } : { ...HEALTHY_TE33A },
};

// ── locomotive type switch ─────────────────────────────────────────────────────
function setLocomotiveType(type) {
  if (!['TE33A', 'KZ8A'].includes(type)) return false;
  state.locomotiveType = type;
  state.locomotiveId   = `${type}-${type === 'KZ8A' ? '001' : '017'}`;
  state.current        = type === 'KZ8A' ? { ...HEALTHY_KZ8A } : { ...HEALTHY_TE33A };
  state.faultType      = null;
  state.faultTick      = 0;
  state.faultMeta      = {};
  return true;
}

// ── mode switch with fault selection ──────────────────────────────────────────
function onModeChange(newMode) {
  state.mode      = newMode;
  state.faultType = null;
  state.faultTick = 0;
  state.faultMeta = {};

  if (newMode === 'fault') {
    if (state.locomotiveType === 'TE33A') {
      state.faultType = choose(['oil_pressure', 'fuel_leak', 'brake_drop', 'overheat']);
      if (state.faultType === 'overheat')
        state.faultMeta.hotCylinder = Math.floor(Math.random() * 12);
    } else {
      state.faultType = choose(['low_voltage', 'igbt_overheat', 'brake_drop', 'axle_heat']);
      if (state.faultType === 'igbt_overheat')
        state.faultMeta.igbtIdx = Math.floor(Math.random() * 4);
      if (state.faultType === 'axle_heat')
        state.faultMeta.axleIdx = Math.floor(Math.random() * 8);
    }
  }
}

// ── control context ────────────────────────────────────────────────────────────
function updateControlContext() {
  const roll = Math.random();
  if (state.mode === 'offline') {
    state.controllerPosition = 0;
    state.brakeCommandActive = false;
  } else if (state.mode === 'fault') {
    if (roll < 0.04) state.controllerPosition = choose([0, 1, 2]);
    if (roll < 0.03) state.brakeCommandActive = !state.brakeCommandActive;
  } else if (state.mode === 'highload') {
    if (roll < 0.03) state.controllerPosition = choose([4, 5, 6]);
    state.brakeCommandActive = false;
  } else {
    if (roll < 0.02) state.controllerPosition = choose([2, 3, 4]);
    if (roll < 0.015) state.brakeCommandActive = !state.brakeCommandActive;
  }
}

// ── TE33A evolution ────────────────────────────────────────────────────────────
function nextTE33A() {
  const t    = state.current;
  const mode = state.mode;
  const next = { ...t };

  const speedTarget = mode === 'highload' ? 90 : 68;
  const rpmTarget   = mode === 'highload' ? 1060 : 920;
  const fuelTarget  = mode === 'highload' ? 900 : 630;

  // Motion
  next.speedKph      = evolve(t.speedKph, speedTarget, 1.2, 0, 140);
  next.radarSpeedKph = evolve(t.radarSpeedKph, next.speedKph, 0.3, 0, 140);
  next.crankshaftRpm = Math.round(evolve(t.crankshaftRpm, rpmTarget, 18, 350, 1100));

  // Pressures — all pulled toward healthy normal values
  next.brakePipePressureAtm           = evolve(t.brakePipePressureAtm, 5.0, 0.02, 2.0, 5.4);
  next.equalizingReservoirPressureAtm = evolve(t.equalizingReservoirPressureAtm, 5.0, 0.02, 4.6, 5.2);
  next.mainReservoirPressureAtm       = evolve(t.mainReservoirPressureAtm, 8.5, 0.04, 7.8, 9.2);
  next.oilPressureKgfCm2              = evolve(t.oilPressureKgfCm2, 5.2, 0.04, 3.6, 6.8);
  next.boostPressureAtm               = evolve(t.boostPressureAtm, mode === 'highload' ? 2.2 : 1.8, 0.03, 0.9, 2.6);
  next.compressorDischargePressureAtm = evolve(t.compressorDischargePressureAtm, 8.2, 0.04, 6.2, 9.3);

  // Fuel
  const drain = mode === 'highload' ? rand(0.012, 0.025) : rand(0.007, 0.016);
  next.fuelLevelPercent      = clamp(t.fuelLevelPercent - drain, 0, 100);
  next.fuelLevelBackupPercent = clamp(next.fuelLevelPercent + rand(-0.4, 0.4), 0, 100);
  next.fuelLevelLiters       = Math.round((next.fuelLevelPercent / 100) * 6400);
  next.fuelConsumptionLph    = evolve(t.fuelConsumptionLph, fuelTarget, 12, 350, 1400);
  next.waterInFuelDetected   = false;
  next.fuelTempC             = evolve(t.fuelTempC, 28, 0.4, 8, 55);

  // Temperatures — narrow healthy targets
  const coolTarget = mode === 'highload' ? 90 : 84;
  next.oilTempC            = evolve(t.oilTempC, mode === 'highload' ? 95 : 88, 0.6, 68, 108);
  next.coolantTempInC      = evolve(t.coolantTempInC, 78, 0.5, 68, 92);
  next.coolantTempOutC     = evolve(t.coolantTempOutC, coolTarget, 0.5, 72, 100);
  next.turbochargerTempC   = evolve(t.turbochargerTempC, 92, 0.7, 65, 125);
  next.cylinderExhaustTempsC = evolveArr(t.cylinderExhaustTempsC,
    mode === 'highload' ? 490 : 420, 4, 320, 620);
  next.gearboxTempsC = evolveArr(t.gearboxTempsC, 74, 0.8, 50, 105);

  // ── fault injection ────────────────────────────────────────────────────────
  if (mode === 'fault') {
    state.faultTick++;
    const prog = Math.min(state.faultTick / 60, 1); // 0→1 over 60 ticks

    switch (state.faultType) {
      case 'oil_pressure':
        next.oilPressureKgfCm2 = clamp(5.2 - prog * 3.6, 1.6, 5.2);
        next.oilTempC          = clamp(88  + prog * 25,   88, 118);
        break;
      case 'fuel_leak':
        next.fuelConsumptionLph  = clamp(630 + prog * 820, 630, 1450);
        next.fuelLevelPercent    = clamp(t.fuelLevelPercent - rand(0.06, 0.18), 0, 100);
        next.fuelLevelLiters     = Math.round((next.fuelLevelPercent / 100) * 6400);
        break;
      case 'brake_drop':
        next.brakePipePressureAtm           = clamp(5.0 - prog * 2.2, 2.5, 5.0);
        next.equalizingReservoirPressureAtm = clamp(5.0 - prog * 1.3, 4.0, 5.0);
        break;
      case 'overheat': {
        const idx = state.faultMeta.hotCylinder ?? 3;
        next.cylinderExhaustTempsC = t.cylinderExhaustTempsC.map((v, i) =>
          i === idx
            ? clamp(v + 3.5 + rand(0, 3), 320, 700)
            : evolve(v, 420, 4, 320, 620)
        );
        next.turbochargerTempC = clamp(92  + prog * 38,  92, 130);
        next.coolantTempOutC   = clamp(84  + prog * 20,  84, 105);
        break;
      }
    }
  }

  state.current = next;
}

// ── KZ8A evolution ─────────────────────────────────────────────────────────────
function nextKZ8A() {
  const t    = state.current;
  const mode = state.mode;
  const next = { ...t };

  const speedTarget   = mode === 'highload' ? 95 : 72;
  const currentTarget = mode === 'highload' ? 2700 : 1850;
  const effortTarget  = mode === 'highload' ? 440 : 300;

  // Motion
  next.speedKph        = evolve(t.speedKph, speedTarget, 1.2, 0, 160);
  next.gpsSpeedKph     = evolve(t.gpsSpeedKph, next.speedKph, 0.4, 0, 160);
  next.tractionCurrentA = Math.round(evolve(t.tractionCurrentA, currentTarget, 55, 0, 3200));
  next.tractiveEffortKN = evolve(t.tractiveEffortKN, effortTarget, 12, 0, 500);

  // Brake pressures — normal ~5 atm
  next.brakePipePressureAtm        = evolve(t.brakePipePressureAtm, 5.0, 0.02, 2.0, 5.4);
  next.brakePipePressurePointsAtm  = evolveArr(t.brakePipePressurePointsAtm, 5.0, 0.025, 2.0, 5.4);
  next.brakeCylinderRodTravelMm    = Math.round(evolve(t.brakeCylinderRodTravelMm, 18, 1.5, 0, 120));
  next.emergencyBrakeHandleActive  = false;

  // Temperatures — healthy narrow bands
  const motorTarget = mode === 'highload' ? 108 : 82;
  const igbtTarget  = mode === 'highload' ? 96  : 73;
  next.tractionMotorWindingTempsC = evolveArr(t.tractionMotorWindingTempsC, motorTarget, 0.9, 40, 140);
  next.igbtTempsC                 = evolveArr(t.igbtTempsC, igbtTarget, 0.9, 40, 125);
  next.axleBoxTempsC              = evolveArr(t.axleBoxTempsC, 42, 0.5, 22, 85);

  // Electrical — tight healthy band (no drifting below warning thresholds)
  next.catenaryVoltageKv          = evolve(t.catenaryVoltageKv, 25.0, 0.22, 23.0, 27.0);
  next.dcLinkVoltageV             = evolve(t.dcLinkVoltageV, 3200, 35, 2950, 3500);
  next.insulationResistanceMohm   = evolve(t.insulationResistanceMohm, 2.8, 0.05, 1.4, 4.8);
  next.tractionMotorCurrentsA     = evolveArr(t.tractionMotorCurrentsA, currentTarget / 6, 35, 0, 4000);
  next.energyConsumedKwh          = t.energyConsumedKwh + rand(0.08, 0.45);
  next.energyRegeneratedKwh       = t.energyRegeneratedKwh + rand(0.01, 0.12);
  next.pantographHydraulicPressureAtm = evolve(t.pantographHydraulicPressureAtm, 14.5, 0.1, 12.8, 15.8);
  next.auxPneumaticPressureBar        = evolve(t.auxPneumaticPressureBar, 8.5, 0.05, 7.6, 9.4);

  // ── fault injection ────────────────────────────────────────────────────────
  if (mode === 'fault') {
    state.faultTick++;
    const prog = Math.min(state.faultTick / 60, 1);

    switch (state.faultType) {
      case 'low_voltage':
        next.catenaryVoltageKv = clamp(25.0 - prog * 9.0, 15.5, 25.0);
        // unbalanced motor currents as voltage collapses
        next.tractionMotorCurrentsA = next.tractionMotorCurrentsA.map((v, i) =>
          clamp(v * (1 - prog * 0.25) + (i % 2 === 0 ? prog * 110 : -prog * 90), 0, 4000)
        );
        break;
      case 'igbt_overheat': {
        const idx = state.faultMeta.igbtIdx ?? 1;
        next.igbtTempsC = t.igbtTempsC.map((v, i) =>
          i === idx
            ? clamp(v + 2.8 + rand(0, 2), 40, 130)
            : evolve(v, 73, 0.9, 40, 95)
        );
        next.tractionMotorWindingTempsC = evolveArr(
          t.tractionMotorWindingTempsC, 82 + prog * 50, 1.2, 40, 145
        );
        break;
      }
      case 'brake_drop':
        next.brakePipePressureAtm = clamp(5.0 - prog * 2.2, 2.5, 5.0);
        next.brakePipePressurePointsAtm = t.brakePipePressurePointsAtm.map((_v, i) =>
          clamp(5.0 - prog * 2.2 - i * 0.04, 2.2, 5.0)
        );
        break;
      case 'axle_heat': {
        const idx = state.faultMeta.axleIdx ?? 2;
        next.axleBoxTempsC = t.axleBoxTempsC.map((v, i) =>
          i === idx
            ? clamp(v + 1.8 + rand(0, 1.5), 22, 100)
            : evolve(v, 42, 0.5, 22, 75)
        );
        break;
      }
    }
  }

  state.current = next;
}

// ── position simulation ────────────────────────────────────────────────────────
let lastLat = START_LAT;
let lastLng = START_LNG;
function makePosition() {
  if (state.mode !== 'offline') {
    const speed = state.current.speedKph || 0;
    lastLat += speed * 0.0000012;
    lastLng += speed * 0.0000018;
  }
  return { lat: Number(lastLat.toFixed(6)), lng: Number(lastLng.toFixed(6)) };
}

// ── packet builder ─────────────────────────────────────────────────────────────
function buildPayload() {
  updateControlContext();
  state.connectionStatus = state.mode === 'offline' ? 'offline' : 'online';
  state.packetSequence  += 1;

  return {
    timestamp:      new Date().toISOString(),
    packetSequence: state.packetSequence,
    locomotiveId:   state.locomotiveId,
    locomotiveType: state.locomotiveType,
    position:       makePosition(),
    routeContext: {
      routeSegmentId:     state.routeSegmentId,
      trackSpeedLimitKph: state.trackSpeedLimitKph,
    },
    controlContext: {
      controllerPosition: state.controllerPosition,
      brakeCommandActive: state.brakeCommandActive,
      movementMode:       state.movementMode,
      locomotiveStanding: state.current.speedKph < 0.5,
    },
    meta: {
      simulatorMode:    state.mode,
      faultType:        state.faultType ?? undefined,
      connectionStatus: state.connectionStatus,
      staleData:        state.mode === 'offline',
    },
    telemetry: state.current,
  };
}

// ── main tick (1 Hz, no extra ticks for highload) ──────────────────────────────
function tick() {
  if (state.locomotiveType === 'KZ8A') nextKZ8A();
  else nextTE33A();

  const payload = buildPayload();
  state.history.push(payload);
  if (state.history.length > state.maxHistory) state.history.shift();

  if (state.mode !== 'offline') {
    broadcast({ type: 'telemetry.raw', payload });
  }
}

// ── WebSocket ──────────────────────────────────────────────────────────────────
const server = http.createServer(app);
const wss    = new WebSocket.Server({ server, path: '/ws' });

function broadcast(obj) {
  const data = JSON.stringify(obj);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(data);
  }
}

wss.on('connection', ws => {
  ws.send(JSON.stringify({ type: 'simulator.status', payload: getStatus() }));
  const latest = state.history[state.history.length - 1];
  if (latest) ws.send(JSON.stringify({ type: 'telemetry.raw', payload: latest }));
});

// ── status helper ──────────────────────────────────────────────────────────────
function getStatus() {
  return {
    mode:               state.mode,
    faultType:          state.faultType,
    faultTick:          state.faultTick,
    locomotiveType:     state.locomotiveType,
    locomotiveId:       state.locomotiveId,
    routeSegmentId:     state.routeSegmentId,
    trackSpeedLimitKph: state.trackSpeedLimitKph,
    historySize:        state.history.length,
    packetSequence:     state.packetSequence,
    websocketPath:      '/ws',
  };
}

// ── REST routes ────────────────────────────────────────────────────────────────
// Control panel UI
app.get('/', (_req, res) =>
  res.sendFile(path.join(__dirname, 'control.html'))
);

app.get('/api/status', (_req, res) => res.json(getStatus()));

app.get('/api/history', (req, res) => {
  const limit = clamp(Number(req.query.limit || 20), 1, 500);
  res.json({ items: state.history.slice(-limit) });
});

app.post('/api/mode', (req, res) => {
  const { mode } = req.body || {};
  if (!['normal', 'fault', 'highload', 'offline'].includes(mode))
    return res.status(400).json({ error: 'Invalid mode' });
  onModeChange(mode);
  broadcast({ type: 'simulator.status', payload: getStatus() });
  res.json(getStatus());
});

app.post('/api/type', (req, res) => {
  const { locomotiveType } = req.body || {};
  if (!setLocomotiveType(locomotiveType))
    return res.status(400).json({ error: 'Invalid locomotiveType' });
  broadcast({ type: 'simulator.status', payload: getStatus() });
  res.json(getStatus());
});

app.post('/api/route', (req, res) => {
  const { trackSpeedLimitKph, routeSegmentId } = req.body || {};
  if (trackSpeedLimitKph !== undefined)
    state.trackSpeedLimitKph = clamp(Number(trackSpeedLimitKph), 10, 200);
  if (routeSegmentId)
    state.routeSegmentId = String(routeSegmentId);
  res.json(getStatus());
});

app.post('/api/control', (req, res) => {
  const { controllerPosition, brakeCommandActive } = req.body || {};
  if (controllerPosition !== undefined)
    state.controllerPosition = clamp(Number(controllerPosition), 0, 8);
  if (brakeCommandActive !== undefined)
    state.brakeCommandActive = Boolean(brakeCommandActive);
  res.json(getStatus());
});

// ── start ──────────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`Raw locomotive simulator  →  http://localhost:${PORT}`);
  console.log(`Control panel            →  http://localhost:${PORT}/`);
  console.log(`WebSocket feed           →  ws://localhost:${PORT}/ws`);
});

// Base tick: 1 Hz
setInterval(tick, 1000);

// Highload extra ticks: fires 9 additional times per second when in highload
// mode, giving a total of x10 the normal rate as required
setInterval(() => {
  if (state.mode === 'highload') {
    for (let i = 0; i < 9; i++) tick();
  }
}, 1000);
