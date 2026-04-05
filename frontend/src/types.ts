export type LocoType = 'TE33A' | 'KZ8A';
export type AlertSeverity = 'warning' | 'critical';
export type HealthStatus = 'normal' | 'warning' | 'critical';
export type HealthGrade = 'A' | 'B' | 'C' | 'D' | 'E';
export type SimulatorMode = 'normal' | 'fault' | 'highload' | 'offline';

export interface Position {
  lat: number;
  lng: number;
}

export interface RouteContext {
  routeSegmentId: string;
  trackSpeedLimitKph: number;
}

export interface ControlContext {
  controllerPosition: number;
  brakeCommandActive: boolean;
  movementMode: string;
  locomotiveStanding: boolean;
}

export interface TelemetryTE33A {
  speedKph: number;
  radarSpeedKph: number;
  crankshaftRpm: number;
  brakePipePressureAtm: number;
  equalizingReservoirPressureAtm: number;
  mainReservoirPressureAtm: number;
  fuelLevelPercent: number;
  fuelLevelLiters: number;
  fuelLevelBackupPercent: number;
  fuelConsumptionLph: number;
  waterInFuelDetected: boolean;
  fuelTempC: number;
  oilTempC: number;
  coolantTempInC: number;
  coolantTempOutC: number;
  cylinderExhaustTempsC: number[];
  turbochargerTempC: number;
  gearboxTempsC: number[];
  oilPressureKgfCm2: number;
  boostPressureAtm: number;
  compressorDischargePressureAtm: number;
}

export interface TelemetryKZ8A {
  speedKph: number;
  gpsSpeedKph: number;
  tractionCurrentA: number;
  tractiveEffortKN: number;
  brakePipePressureAtm: number;
  brakePipePressurePointsAtm: number[];
  brakeCylinderRodTravelMm: number;
  emergencyBrakeHandleActive: boolean;
  tractionMotorWindingTempsC: number[];
  igbtTempsC: number[];
  axleBoxTempsC: number[];
  catenaryVoltageKv: number;
  tractionMotorCurrentsA: number[];
  dcLinkVoltageV: number;
  insulationResistanceMohm: number;
  energyConsumedKwh: number;
  energyRegeneratedKwh: number;
  pantographHydraulicPressureAtm: number;
  auxPneumaticPressureBar: number;
}

export type Telemetry = TelemetryTE33A | TelemetryKZ8A;

export interface Alert {
  id: string;
  severity: AlertSeverity;
  parameter: string;
  label: string;
  message: string;
  recommendation: string;
  value: number;
  unit: string;
}

export interface HealthFactor {
  parameter: string;
  label: string;
  status: HealthStatus;
  value: number;
  unit: string;
  weight: number;
  contribution: number;
  maxContribution: number;
  loss: number;
}

export interface HealthIndex {
  score: number;
  grade: HealthGrade;
  status: HealthStatus;
  factors: HealthFactor[];
}

export interface Meta {
  simulatorMode: SimulatorMode;
  faultType?: string;
  connectionStatus: string;
  staleData: boolean;
}

export interface ProcessedTelemetry {
  timestamp: string;
  packetSequence: number;
  locomotiveId: string;
  locomotiveType: LocoType;
  position: Position;
  routeContext: RouteContext;
  controlContext: ControlContext;
  telemetry: Telemetry;
  alerts: Alert[];
  healthIndex: HealthIndex;
  meta: Meta;
}

export interface WsMessage {
  type: 'telemetry.processed' | 'backend.status';
  locoId?: string;
  payload: ProcessedTelemetry | Record<string, unknown>;
}

export interface FleetLocoSummary {
  id: string;
  type: LocoType;
  label: string;
  connected: boolean;
  healthScore: number | null;
  healthGrade: HealthGrade | null;
  healthStatus: HealthStatus | null;
  alertCount: number;
  position: Position | null;
  speedKph: number | null;
  lastSeen: string | null;
}

// For live chart data points
export interface ChartPoint {
  ts: string;
  value: number;
}
