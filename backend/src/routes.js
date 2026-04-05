'use strict';

const express = require('express');
const PDFDocument = require('pdfkit');
const { getHistory, getRecentAlerts, getHealthTimeline, getExportRows } = require('./db');
const { getStats, getConnectionStatus } = require('./ingest');
const { getClientCount, getLatestAll } = require('./wsServer');
const { TE33A_THRESHOLDS, KZ8A_THRESHOLDS } = require('./thresholds');
const { getFleet } = require('./fleet');

const router = express.Router();

/**
 * @openapi
 * /api/health:
 *   get:
 *     summary: Service health check
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Service is up
 */
router.get('/health', (_req, res) => {
  res.json({ ok: true, ts: new Date().toISOString() });
});

/**
 * @openapi
 * /api/status:
 *   get:
 *     summary: Backend ingest stats and WebSocket client count
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Status object
 */
router.get('/status', (_req, res) => {
  const ingest = getStats();
  res.json({
    ok: true,
    ingest,
    wsClients: getClientCount(),
    uptime: process.uptime(),
    ts: new Date().toISOString()
  });
});

/**
 * @openapi
 * /api/fleet:
 *   get:
 *     summary: Fleet overview — all locomotives with latest health and connection status
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Fleet summary array
 */
router.get('/fleet', (_req, res) => {
  const fleet      = getFleet();
  const latest     = getLatestAll();
  const connStatus = getConnectionStatus();

  const locos = fleet.map(entry => {
    const data = latest[entry.id];
    return {
      id:             entry.id,
      type:           entry.type,
      label:          entry.label,
      connected:      (connStatus[entry.id] ?? 'disconnected') === 'connected',
      healthScore:    data?.healthIndex?.score    ?? null,
      healthGrade:    data?.healthIndex?.grade    ?? null,
      healthStatus:   data?.healthIndex?.status   ?? null,
      alertCount:     data?.alerts?.length        ?? 0,
      position:       data?.position              ?? null,
      speedKph:       (data?.telemetry)?.speedKph ?? null,
      lastSeen:       data?.timestamp             ?? null,
    };
  });

  res.json({ count: locos.length, locos });
});

/**
 * @openapi
 * /api/history:
 *   get:
 *     summary: Historical telemetry packets
 *     tags: [Telemetry]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 100, maximum: 1500 }
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: locomotiveId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: List of processed telemetry packets
 */
router.get('/history', (req, res) => {
  const { limit = '100', from, to, locomotiveId } = req.query;
  try {
    const items = getHistory({ limit: parseInt(limit, 10), from, to, locomotiveId });
    res.json({ count: items.length, items });
  } catch (err) {
    console.error('[API] /history error:', err.message);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

/**
 * @openapi
 * /api/health-timeline:
 *   get:
 *     summary: Health score over time (for trend chart)
 *     tags: [Telemetry]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 200, maximum: 1000 }
 *       - in: query
 *         name: locomotiveId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Timeline of health scores
 */
router.get('/health-timeline', (req, res) => {
  const { limit = '200', locomotiveId } = req.query;
  try {
    const items = getHealthTimeline({ limit: parseInt(limit, 10), locomotiveId });
    res.json({ count: items.length, items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch timeline' });
  }
});

/**
 * @openapi
 * /api/alerts:
 *   get:
 *     summary: Recent alert log
 *     tags: [Telemetry]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 100, maximum: 500 }
 *       - in: query
 *         name: locomotiveId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: List of recent alerts
 */
router.get('/alerts', (req, res) => {
  const { limit = '100', locomotiveId } = req.query;
  try {
    const items = getRecentAlerts({ limit: parseInt(limit, 10), locomotiveId });
    res.json({ count: items.length, items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
});

/**
 * @openapi
 * /api/thresholds:
 *   get:
 *     summary: Threshold configuration for a locomotive type
 *     tags: [Config]
 *     parameters:
 *       - in: query
 *         name: type
 *         schema: { type: string, enum: [TE33A, KZ8A], default: TE33A }
 *     responses:
 *       200:
 *         description: Threshold definitions
 */
router.get('/thresholds', (req, res) => {
  const { type = 'TE33A' } = req.query;
  const defs = type === 'KZ8A' ? KZ8A_THRESHOLDS : TE33A_THRESHOLDS;
  res.json({ locomotiveType: type, thresholds: defs });
});

/**
 * @openapi
 * /api/export:
 *   get:
 *     summary: Export telemetry data as CSV, JSON, or PDF report
 *     tags: [Export]
 *     parameters:
 *       - in: query
 *         name: format
 *         schema: { type: string, enum: [csv, json, pdf], default: csv }
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: locomotiveId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: File download (CSV / JSON / PDF)
 */
router.get('/export', (req, res) => {
  const { from, to, locomotiveId, format = 'csv' } = req.query;
  try {
    if (format === 'pdf') {
      return exportPDF(res, { from, to, locomotiveId });
    }

    const rows = getExportRows({ from, to, locomotiveId });

    if (format === 'json') {
      res.setHeader('Content-Disposition', 'attachment; filename="telemetry_export.json"');
      res.json({ count: rows.length, rows });
      return;
    }

    // CSV
    const headers = Object.keys(rows[0] || {
      ts: '', locomotive_id: '', locomotive_type: '', lat: '', lng: '',
      route_segment: '', speed_limit: '', simulator_mode: '',
      health_score: '', health_grade: '', health_status: '', alert_count: ''
    });
    const csvLines = [
      headers.join(','),
      ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(','))
    ];
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="telemetry_export.csv"');
    res.send(csvLines.join('\n'));
  } catch (err) {
    console.error('[API] /export error:', err.message);
    res.status(500).json({ error: 'Export failed' });
  }
});

function exportPDF(res, { from, to, locomotiveId }) {
  try {
    const rows = getExportRows({ from, to, locomotiveId });
    const alerts = getRecentAlerts({ limit: 50, locomotiveId });
    const timeline = getHealthTimeline({ limit: 200, locomotiveId });

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="telemetry_report.pdf"');
    doc.pipe(res);

    // ── Header bar ──────────────────────────────────────────────────────────
    doc.rect(0, 0, doc.page.width, 72).fill('#0f1629');
    doc.fillColor('#3b82f6').fontSize(20).font('Helvetica-Bold')
      .text('Locomotive Digital Twin', 50, 18);
    doc.fillColor('#94a3b8').fontSize(10).font('Helvetica')
      .text('Telemetry Report', 50, 44);
    doc.fillColor('#64748b').fontSize(8)
      .text(`Generated: ${new Date().toUTCString()}`, 300, 44, { align: 'right', width: doc.page.width - 350 });

    doc.moveDown(3.5);

    // ── Summary box ─────────────────────────────────────────────────────────
    const latest = rows[rows.length - 1];
    const locoId   = latest?.locomotive_id ?? locomotiveId ?? 'N/A';
    const locoType = latest?.locomotive_type ?? 'N/A';
    const timeFrom = rows[0]?.ts ?? from ?? 'N/A';
    const timeTo   = latest?.ts ?? to ?? 'N/A';
    const scores   = timeline.map(t => t.health_score).filter(s => s != null);
    const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    const minScore = scores.length ? Math.min(...scores) : null;

    const boxY = doc.y;
    doc.fillColor('#1e293b').roundedRect(50, boxY, doc.page.width - 100, 85, 6).fill();
    doc.fillColor('#e2e8f0').fontSize(11).font('Helvetica-Bold').text('Summary', 65, boxY + 10);
    doc.font('Helvetica').fontSize(9).fillColor('#94a3b8');
    doc.text(`Locomotive:  ${locoId}  (${locoType})`, 65, boxY + 28);
    doc.text(`Period:  ${new Date(timeFrom).toLocaleString()} → ${new Date(timeTo).toLocaleString()}`, 65, boxY + 42);
    doc.text(`Packets: ${rows.length}   Alerts: ${alerts.length}`, 65, boxY + 56);
    if (avgScore !== null) {
      doc.text(`Avg Health Score: ${avgScore}   Min: ${minScore}`, 65, boxY + 70);
    }
    doc.moveDown(5.5);

    // ── Health Score Timeline chart ──────────────────────────────────────────
    doc.fillColor('#3b82f6').fontSize(12).font('Helvetica-Bold').text('Health Score Timeline');
    doc.moveDown(0.4);

    if (timeline.length > 0) {
      const cX = 50, cY = doc.y, cW = doc.page.width - 100, cH = 90;
      doc.fillColor('#0f1629').rect(cX, cY, cW, cH).fill();

      // horizontal grid + labels
      [25, 50, 75, 100].forEach(level => {
        const ly = cY + cH - (level / 100) * cH;
        doc.strokeColor('#1e293b').lineWidth(0.5).moveTo(cX, ly).lineTo(cX + cW, ly).stroke();
        doc.fillColor('#475569').fontSize(7).text(String(level), cX - 22, ly - 4);
      });

      // color-coded line
      const step = cW / Math.max(timeline.length - 1, 1);
      for (let i = 1; i < timeline.length; i++) {
        const score = timeline[i].health_score ?? 0;
        const color = score >= 75 ? '#10b981' : score >= 45 ? '#f59e0b' : '#ef4444';
        const x1 = cX + (i - 1) * step, y1 = cY + cH - ((timeline[i - 1].health_score ?? 0) / 100) * cH;
        const x2 = cX + i * step,       y2 = cY + cH - (score / 100) * cH;
        doc.strokeColor(color).lineWidth(1.5).moveTo(x1, y1).lineTo(x2, y2).stroke();
      }

      doc.fillColor('#64748b').fontSize(7.5).font('Helvetica')
        .text(`${timeline.length} data points`, cX, cY + cH + 3);
      doc.moveDown(4);
    }

    // ── Alerts ───────────────────────────────────────────────────────────────
    if (doc.y > doc.page.height - 130) doc.addPage();
    doc.fillColor('#3b82f6').fontSize(12).font('Helvetica-Bold').text('Alerts');
    doc.moveDown(0.4);

    if (alerts.length === 0) {
      doc.fillColor('#10b981').fontSize(9).font('Helvetica').text('No alerts recorded.');
    } else {
      const colTs = 50, colSev = 175, colLabel = 240, colMsg = 315;
      const tblHdrY = doc.y;
      doc.fillColor('#1e293b').rect(50, tblHdrY, doc.page.width - 100, 15).fill();
      doc.fillColor('#94a3b8').fontSize(7.5).font('Helvetica-Bold');
      doc.text('Timestamp', colTs, tblHdrY + 4);
      doc.text('Severity',  colSev, tblHdrY + 4);
      doc.text('Parameter', colLabel, tblHdrY + 4);
      doc.text('Message',   colMsg, tblHdrY + 4, { width: 210 });
      doc.moveDown(0.3);

      alerts.slice(0, 25).forEach((alert, idx) => {
        if (doc.y > doc.page.height - 60) doc.addPage();
        const rY = doc.y;
        if (idx % 2 === 0) doc.fillColor('#0f1629').rect(50, rY, doc.page.width - 100, 13).fill();
        const color = alert.severity === 'critical' ? '#ef4444' : '#f59e0b';
        doc.fillColor('#94a3b8').fontSize(7).font('Helvetica');
        doc.text(new Date(alert.ts).toLocaleString(), colTs, rY + 3, { width: 120 });
        doc.fillColor(color).text(alert.severity.toUpperCase(), colSev, rY + 3);
        doc.fillColor('#cbd5e1').text(alert.label ?? alert.parameter, colLabel, rY + 3, { width: 70 });
        doc.fillColor('#94a3b8').text(alert.message ?? '', colMsg, rY + 3, { width: 210 });
        doc.moveDown(0.55);
      });
      if (alerts.length > 25) {
        doc.fillColor('#64748b').fontSize(7.5).text(`... and ${alerts.length - 25} more alerts`);
      }
    }

    doc.moveDown(1);

    // ── Telemetry table ───────────────────────────────────────────────────────
    if (doc.y > doc.page.height - 140) doc.addPage();
    doc.fillColor('#3b82f6').fontSize(12).font('Helvetica-Bold').text('Telemetry Log (last 20 packets)');
    doc.moveDown(0.4);

    const cols      = ['ts', 'health_score', 'health_grade', 'health_status', 'simulator_mode', 'alert_count'];
    const colLabels = ['Timestamp', 'Score', 'Grade', 'Status', 'Mode', 'Alerts'];
    const colWidths = [145, 45, 38, 62, 60, 42];

    const tblY = doc.y;
    doc.fillColor('#1e293b').rect(50, tblY, doc.page.width - 100, 15).fill();
    doc.fillColor('#94a3b8').fontSize(7.5).font('Helvetica-Bold');
    let cx = 50;
    colLabels.forEach((lbl, i) => { doc.text(lbl, cx, tblY + 4, { width: colWidths[i] }); cx += colWidths[i]; });
    doc.moveDown(0.3);

    rows.slice(-20).forEach((row, idx) => {
      if (doc.y > doc.page.height - 50) doc.addPage();
      const rY = doc.y;
      if (idx % 2 === 0) doc.fillColor('#0f1629').rect(50, rY, doc.page.width - 100, 13).fill();
      doc.fillColor('#94a3b8').fontSize(7).font('Helvetica');
      let rx = 50;
      cols.forEach((col, i) => {
        let val = String(row[col] ?? '');
        if (col === 'ts') val = new Date(val).toLocaleString();
        doc.text(val, rx, rY + 3, { width: colWidths[i] });
        rx += colWidths[i];
      });
      doc.moveDown(0.5);
    });

    // ── Footer ──────────────────────────────────────────────────────────────
    doc.moveDown(2);
    doc.fillColor('#334155').fontSize(7.5).font('Helvetica')
      .text('Locomotive Digital Twin — КТЖ Hackathon', { align: 'center' });

    doc.end();
  } catch (err) {
    console.error('[API] PDF export error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'PDF export failed' });
  }
}

module.exports = router;
