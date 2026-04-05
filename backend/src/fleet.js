'use strict';

/**
 * Fleet registry — defines which locomotive sources the backend connects to.
 * Configured via FLEET_CONFIG env var (JSON array), or falls back to
 * per-locomotive env vars SIMULATOR_URL / SIMULATOR_URL_2 / SIMULATOR_URL_3,
 * or finally to localhost defaults for local development.
 */

const DEFAULT_FLEET = [
  {
    id:    process.env.LOCO_ID_1    || 'TE33A-017',
    type:  process.env.LOCO_TYPE_1  || 'TE33A',
    wsUrl: process.env.SIMULATOR_URL  || 'ws://localhost:8080/ws',
    label: process.env.LOCO_LABEL_1   || 'Astana–Karaganda 1',
  },
  {
    id:    process.env.LOCO_ID_2    || 'KZ8A-001',
    type:  process.env.LOCO_TYPE_2  || 'KZ8A',
    wsUrl: process.env.SIMULATOR_URL_2 || 'ws://localhost:8081/ws',
    label: process.env.LOCO_LABEL_2   || 'Almaty–Shymkent 1',
  },
  {
    id:    process.env.LOCO_ID_3    || 'TE33A-042',
    type:  process.env.LOCO_TYPE_3  || 'TE33A',
    wsUrl: process.env.SIMULATOR_URL_3 || 'ws://localhost:8082/ws',
    label: process.env.LOCO_LABEL_3   || 'Karaganda–Balkhash 1',
  },
];

let fleet = DEFAULT_FLEET;

if (process.env.FLEET_CONFIG) {
  try {
    fleet = JSON.parse(process.env.FLEET_CONFIG);
  } catch (err) {
    console.error('[Fleet] Invalid FLEET_CONFIG JSON, using defaults:', err.message);
  }
}

function getFleet() {
  return fleet;
}

function getLocoById(id) {
  return fleet.find(l => l.id === id) ?? null;
}

module.exports = { getFleet, getLocoById };
