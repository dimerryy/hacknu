'use strict';

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_DIR              = process.env.DB_DIR || path.join(__dirname, '..', 'data');
const DB_PATH             = path.join(DB_DIR, 'telemetry.db');
const DB_RETENTION_HOURS  = parseInt(process.env.DB_RETENTION_HOURS || '72', 10);

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new Database(DB_PATH);

// Enable WAL for better write performance
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS telemetry (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    ts              TEXT NOT NULL,
    packet_seq      INTEGER,
    locomotive_id   TEXT,
    locomotive_type TEXT,
    lat             REAL,
    lng             REAL,
    route_segment   TEXT,
    speed_limit     REAL,
    simulator_mode  TEXT,
    health_score    INTEGER,
    health_grade    TEXT,
    health_status   TEXT,
    alert_count     INTEGER DEFAULT 0,
    raw_json        TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_telemetry_ts ON telemetry(ts);
  CREATE INDEX IF NOT EXISTS idx_telemetry_loco ON telemetry(locomotive_id, ts);

  CREATE TABLE IF NOT EXISTS alerts (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    ts              TEXT NOT NULL,
    locomotive_id   TEXT,
    severity        TEXT,
    parameter       TEXT,
    label           TEXT,
    message         TEXT,
    recommendation  TEXT,
    value           REAL,
    unit            TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_alerts_ts ON alerts(ts);
  CREATE INDEX IF NOT EXISTS idx_alerts_loco ON alerts(locomotive_id, ts);
`);

// Prepared statements
const insertTelemetry = db.prepare(`
  INSERT INTO telemetry
    (ts, packet_seq, locomotive_id, locomotive_type, lat, lng,
     route_segment, speed_limit, simulator_mode,
     health_score, health_grade, health_status, alert_count, raw_json)
  VALUES
    (@ts, @packet_seq, @locomotive_id, @locomotive_type, @lat, @lng,
     @route_segment, @speed_limit, @simulator_mode,
     @health_score, @health_grade, @health_status, @alert_count, @raw_json)
`);

const insertAlert = db.prepare(`
  INSERT INTO alerts
    (ts, locomotive_id, severity, parameter, label, message, recommendation, value, unit)
  VALUES
    (@ts, @locomotive_id, @severity, @parameter, @label, @message, @recommendation, @value, @unit)
`);

const pruneOld = db.prepare(
  `DELETE FROM telemetry WHERE ts < datetime('now', '-${DB_RETENTION_HOURS} hours')`
);

const pruneOldAlerts = db.prepare(
  `DELETE FROM alerts WHERE ts < datetime('now', '-${DB_RETENTION_HOURS} hours')`
);

function saveTelemetry(processed) {
  const { timestamp, packetSequence, locomotiveId, locomotiveType,
          position, routeContext, meta, healthIndex, alerts } = processed;

  insertTelemetry.run({
    ts: timestamp,
    packet_seq: packetSequence,
    locomotive_id: locomotiveId,
    locomotive_type: locomotiveType,
    lat: position?.lat ?? null,
    lng: position?.lng ?? null,
    route_segment: routeContext?.routeSegmentId ?? null,
    speed_limit: routeContext?.trackSpeedLimitKph ?? null,
    simulator_mode: meta?.simulatorMode ?? null,
    health_score: healthIndex?.score ?? null,
    health_grade: healthIndex?.grade ?? null,
    health_status: healthIndex?.status ?? null,
    alert_count: alerts?.length ?? 0,
    raw_json: JSON.stringify(processed)
  });

  if (alerts && alerts.length > 0) {
    for (const alert of alerts) {
      insertAlert.run({
        ts: timestamp,
        locomotive_id: locomotiveId,
        severity: alert.severity,
        parameter: alert.parameter,
        label: alert.label,
        message: alert.message,
        recommendation: alert.recommendation,
        value: alert.value ?? null,
        unit: alert.unit ?? null
      });
    }
  }
}

function getHistory({ limit = 100, from, to, locomotiveId } = {}) {
  let sql = 'SELECT raw_json FROM telemetry WHERE 1=1';
  const params = [];

  if (from) { sql += ' AND ts >= ?'; params.push(from); }
  if (to)   { sql += ' AND ts <= ?'; params.push(to); }
  if (locomotiveId) { sql += ' AND locomotive_id = ?'; params.push(locomotiveId); }

  sql += ' ORDER BY ts DESC LIMIT ?';
  params.push(Math.min(limit, 1500));

  return db.prepare(sql).all(...params).map(r => JSON.parse(r.raw_json)).reverse();
}

function getRecentAlerts({ limit = 100, locomotiveId } = {}) {
  let sql = 'SELECT * FROM alerts WHERE 1=1';
  const params = [];

  if (locomotiveId) { sql += ' AND locomotive_id = ?'; params.push(locomotiveId); }

  sql += ' ORDER BY ts DESC LIMIT ?';
  params.push(Math.min(limit, 500));

  return db.prepare(sql).all(...params);
}

function getHealthTimeline({ limit = 200, locomotiveId } = {}) {
  let sql = 'SELECT ts, health_score, health_grade, health_status, alert_count FROM telemetry WHERE 1=1';
  const params = [];

  if (locomotiveId) { sql += ' AND locomotive_id = ?'; params.push(locomotiveId); }

  sql += ' ORDER BY ts DESC LIMIT ?';
  params.push(Math.min(limit, 1000));

  return db.prepare(sql).all(...params).reverse();
}

// Export raw telemetry as flat rows for CSV
function getExportRows({ from, to, locomotiveId } = {}) {
  let sql = 'SELECT ts, locomotive_id, locomotive_type, lat, lng, route_segment, speed_limit, simulator_mode, health_score, health_grade, health_status, alert_count FROM telemetry WHERE 1=1';
  const params = [];

  if (from) { sql += ' AND ts >= ?'; params.push(from); }
  if (to)   { sql += ' AND ts <= ?'; params.push(to); }
  if (locomotiveId) { sql += ' AND locomotive_id = ?'; params.push(locomotiveId); }

  sql += ' ORDER BY ts ASC LIMIT 5000';

  return db.prepare(sql).all(...params);
}

// Prune old data (run periodically)
function pruneOldData() {
  pruneOld.run();
  pruneOldAlerts.run();
}

module.exports = { saveTelemetry, getHistory, getRecentAlerts, getHealthTimeline, getExportRows, pruneOldData };
