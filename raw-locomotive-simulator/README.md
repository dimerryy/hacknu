# Raw Locomotive Telemetry Simulator

This simulator emits **raw sensor telemetry only** for two locomotive types:
- `TE33A` (diesel locomotive)
- `KZ8A` (electric locomotive)

It does **not** calculate health index or alerts. Your backend should ingest the raw stream and compute:
- thresholds
- alerts
- health score
- recommendations
- replay summaries

## Features
- WebSocket stream with raw telemetry payloads
- REST controls for mode and locomotive type
- `normal`, `fault`, `highload`, and `offline` modes
- Short in-memory history buffer

## Install

```bash
npm install
npm start
```

Server starts on `http://localhost:8080`.
WebSocket endpoint: `ws://localhost:8080/ws`

## API

### Get simulator status
```bash
curl http://localhost:8080/api/status
```

### Get recent history
```bash
curl "http://localhost:8080/api/history?limit=20"
```

### Switch mode
```bash
curl -X POST http://localhost:8080/api/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"fault"}'
```

Modes:
- `normal`
- `fault`
- `highload`
- `offline`

### Switch locomotive type
```bash
curl -X POST http://localhost:8080/api/type \
  -H "Content-Type: application/json" \
  -d '{"locomotiveType":"KZ8A"}'
```

### Change route context
```bash
curl -X POST http://localhost:8080/api/route \
  -H "Content-Type: application/json" \
  -d '{"trackSpeedLimitKph":90,"routeSegmentId":"SEG-105"}'
```

## Event types

### WebSocket message
```json
{
  "type": "telemetry.raw",
  "payload": {
    "timestamp": "2026-04-04T12:00:00.000Z",
    "packetSequence": 12,
    "locomotiveId": "TE33A-017",
    "locomotiveType": "TE33A",
    "position": { "lat": 51.1694, "lng": 71.4491 },
    "routeContext": {
      "routeSegmentId": "SEG-102",
      "trackSpeedLimitKph": 80
    },
    "controlContext": {
      "controllerPosition": 3,
      "brakeCommandActive": false,
      "movementMode": "traction",
      "locomotiveStanding": false
    },
    "meta": {
      "simulatorMode": "normal",
      "connectionStatus": "online",
      "staleData": false
    },
    "telemetry": {
      "speedKph": 68.2,
      "brakePipePressureAtm": 4.9,
      "fuelLevelPercent": 42,
      "oilTempC": 88
    }
  }
}
```

## Raw fields by locomotive type

### TE33A
- speedKph
- radarSpeedKph
- crankshaftRpm
- brakePipePressureAtm
- equalizingReservoirPressureAtm
- mainReservoirPressureAtm
- fuelLevelPercent
- fuelLevelLiters
- fuelLevelBackupPercent
- fuelConsumptionLph
- waterInFuelDetected
- fuelTempC
- oilTempC
- coolantTempInC
- coolantTempOutC
- cylinderExhaustTempsC
- turbochargerTempC
- gearboxTempsC
- oilPressureKgfCm2
- boostPressureAtm
- compressorDischargePressureAtm

### KZ8A
- speedKph
- gpsSpeedKph
- tractionCurrentA
- tractiveEffortKN
- brakePipePressureAtm
- brakePipePressurePointsAtm
- brakeCylinderRodTravelMm
- emergencyBrakeHandleActive
- tractionMotorWindingTempsC
- igbtTempsC
- axleBoxTempsC
- catenaryVoltageKv
- tractionMotorCurrentsA
- dcLinkVoltageV
- insulationResistanceMohm
- energyConsumedKwh
- energyRegeneratedKwh
- pantographHydraulicPressureAtm
- auxPneumaticPressureBar

## Notes
- `offline` mode suppresses WebSocket telemetry emission to simulate loss of connectivity.
- `fault` mode injects degraded raw sensor values, but still does not emit alerts.
- `highload` mode emits additional raw telemetry packets.
