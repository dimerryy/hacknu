'use strict';

require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const basicAuth = require('express-basic-auth');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const { initWsServer } = require('./wsServer');
const { startIngest } = require('./ingest');
const { pruneOldData } = require('./db');
const routes = require('./routes');

const PORT = process.env.PORT || 3001;
const API_USER     = process.env.API_USER     || 'admin';
const API_PASSWORD = process.env.API_PASSWORD || 'changeme';
const AUTH_ENABLED = process.env.AUTH_ENABLED !== 'false';

const authMiddleware = basicAuth({
  authorizer: (username, password) => {
    // Admin: exact username match
    const adminOk = basicAuth.safeCompare(username, API_USER) && basicAuth.safeCompare(password, API_PASSWORD);
    // Engineer: any loco ID username, same shared password
    const engineerOk = basicAuth.safeCompare(password, API_PASSWORD);
    return adminOk || engineerOk;
  },
  challenge: true,
  realm: 'Locomotive Dashboard',
});

const app = express();
app.use(cors());
app.use(express.json());

// ── Swagger / OpenAPI ────────────────────────────────────────────────────────
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Locomotive Digital Twin API',
      version: '1.0.0',
      description: 'REST API for the locomotive telemetry dashboard. Provides historical data, health timeline, alerts, threshold configuration, and data export (CSV / JSON / PDF).'
    },
    servers: [{ url: `http://localhost:${PORT}`, description: 'Local backend' }],
    tags: [
      { name: 'System',    description: 'Health checks and ingest stats' },
      { name: 'Telemetry', description: 'Historical packets and health timeline' },
      { name: 'Config',    description: 'Threshold configuration' },
      { name: 'Export',    description: 'Data export endpoints' }
    ]
  },
  apis: ['./src/routes.js']
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Locomotive API Docs',
  customCss: '.swagger-ui .topbar { background: #0f1629; } .swagger-ui .topbar-wrapper img { display: none; }'
}));

// Serve raw OpenAPI JSON for tooling
app.get('/api/openapi.json', (_req, res) => res.json(swaggerSpec));

// ── API routes ───────────────────────────────────────────────────────────────
if (AUTH_ENABLED) {
  app.use('/api', authMiddleware);
}
app.use('/api', routes);

const server = http.createServer(app);

initWsServer(server);
startIngest();
setInterval(pruneOldData, 60 * 60 * 1000);

server.listen(PORT, () => {
  console.log(`[Backend] HTTP listening on http://localhost:${PORT}`);
  console.log(`[Backend] WebSocket on ws://localhost:${PORT}/ws`);
  console.log(`[Backend] Swagger docs: http://localhost:${PORT}/api/docs`);
});
