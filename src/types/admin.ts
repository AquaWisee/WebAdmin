import { UserRef, UserRole } from './auth';
import {
  AlertSeverity,
  AlertStatus,
  AlertSummary,
  DeviceStatus,
  EquipmentType,
  RecordStatus,
} from './dashboard';

export type ChannelType = 'FLOW' | 'TANK_LEVEL' | 'PUMP_CURRENT' | 'WATER_CONTACT';
export type ChannelHealth = 'OK' | 'STALE';
export type ConsumptionPeriod = 'TODAY' | 'WEEK' | 'MONTH';

export interface ZoneDto {
  id: string;
  facilityId: string;
  code: string;
  name: string;
  locationDescription: string | null;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  dailyLimitLiters: number | null;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ZoneRequest {
  code: string;
  name: string;
  locationDescription: string | null;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  dailyLimitLiters: number | null;
  status?: RecordStatus;
}

export interface FacilityRequest {
  code: string;
  name: string;
  type: string | null;
  address: string | null;
  timeZone: string | null;
  status?: RecordStatus;
}

export interface TankSpec {
  capacityLiters: number;
  heightCm: number;
  sensorOffsetCm: number;
}

export interface PumpSpec {
  runningAmps: number;
}

export interface EquipmentDto {
  id: string;
  facilityId: string;
  code: string;
  name: string;
  type: EquipmentType;
  zone: {
    id: string;
    code: string;
    name: string;
    locationDescription: string | null;
  } | null;
  brand: string | null;
  model: string | null;
  serialNo: string | null;
  locationDescription: string | null;
  tank: TankSpec | null;
  pump: PumpSpec | null;
  installedAt: string | null;
  notes: string | null;
  qrPayload: string;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentRequest {
  facilityId: string;
  zoneId: string | null;
  code: string;
  name: string;
  type: EquipmentType;
  brand: string | null;
  model: string | null;
  serialNo: string | null;
  locationDescription: string | null;
  tank: TankSpec | null;
  pump: PumpSpec | null;
  installedAt: string | null;
  notes: string | null;
}

export interface ChannelDto {
  id: string;
  deviceId: string;
  channelKey: string;
  type: ChannelType;
  model: string | null;
  zoneId: string | null;
  equipmentId: string | null;
  locationDescription: string | null;
  activeKFactor: number | null;
  health: ChannelHealth;
  lastReadingAt: string | null;
  status: RecordStatus;
}

export interface DeviceDto {
  id: string;
  facilityId: string;
  deviceCode: string;
  name: string;
  status: DeviceStatus;
  firmwareVersion: string | null;
  ipAddress: string | null;
  rssi: number | null;
  lastSeenAt: string | null;
  lastHeartbeatAt: string | null;
  hasCredentials: boolean;
  channels: ChannelDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ZoneConsumption {
  zoneId: string;
  period: ConsumptionPeriod;
  from: string;
  to: string;
  liters: number;
  cubicMeters: number;
  estimatedCostPhp: number | null;
  currentFlowLpm: number;
  lastReadingAt: string | null;
}

export interface TankPoint {
  t: string;
  levelPct: number;
  volumeLiters: number | null;
}

export interface PumpPoint {
  t: string;
  avgAmps: number;
  runningSeconds: number;
}

export interface EquipmentSeries<TPoint = TankPoint | PumpPoint> {
  equipmentId: string;
  equipmentType: EquipmentType;
  from: string;
  to: string;
  bucket: string;
  points: TPoint[];
}

export interface ReadingDto {
  channelId: string;
  channelKey: string;
  channelType: ChannelType;
  deviceId: string;
  deviceCode: string;
  zoneId: string | null;
  equipmentId: string | null;
  value: number;
  unit: string;
  volumeLiters: number | null;
  deviceTs: string;
  stale: boolean;
}

export interface LatestReadings {
  readings: ReadingDto[];
  asOf: string;
}

export interface RuleParams {
  minutes?: number | null;
  breakMinutes?: number | null;
  minFlowLpm?: number | null;
  consecutiveWet?: number | null;
  levelPct?: number | null;
  maxStarts?: number | null;
  windowMinutes?: number | null;
  missedHeartbeats?: number | null;
}

export interface RuleDto {
  rule: string;
  enabled: boolean;
  severity: AlertSeverity;
  params: RuleParams;
  saved: boolean;
  updatedAt: string | null;
  updatedBy: { id: string; fullName: string } | null;
}

export interface ZoneRulesDto {
  zoneId: string;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  dailyLimitLiters: number | null;
  rules: RuleDto[];
}

export interface EquipmentRulesDto {
  equipmentId: string;
  equipmentType: EquipmentType;
  rules: RuleDto[];
}

export interface RuleInput {
  rule: string;
  enabled: boolean;
  severity: AlertSeverity;
  params: RuleParams;
}

export interface UserDto {
  id: string;
  employeeNo: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: RecordStatus;
  lastLoginAt: string | null;
  facilityIds: string[];
  createdAt: string;
}

export interface CreateUserRequest {
  employeeNo: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  password: string;
  facilityIds: string[];
}

export interface UpdateUserRequest {
  employeeNo: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  facilityIds: string[];
  newPassword: string | null;
}

export interface AlertDetail {
  alert: AlertSummary;
  details: Record<string, unknown>;
  rule: { enabled: boolean; severity: AlertSeverity; params: RuleParams } | null;
  durationSeconds: number;
  estimatedCostPhp: number | null;
  acknowledgedBy: UserRef | null;
  closedBy: UserRef | null;
  closeReason: string | null;
  latestReadings: ReadingDto[];
  chartFrom: string;
  chartTo: string;
}
