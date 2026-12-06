export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export type RecordStatus = 'ACTIVE' | 'INACTIVE';
export type EquipmentType = 'PUMP' | 'TANK' | 'PIPE_SECTION' | 'FIXTURE' | 'OTHER';
export type DeviceStatus = 'ONLINE' | 'STALE' | 'OFFLINE';
export type TankState = 'NORMAL' | 'LOW' | 'CRITICAL';
export type PumpStatus = 'RUNNING' | 'STOPPED' | 'UNKNOWN';
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH';
export type AlertStatus =
  | 'OPEN'
  | 'ACKNOWLEDGED'
  | 'IN_MAINTENANCE'
  | 'RESOLVED'
  | 'DISMISSED';

export interface FacilityDto {
  id: string;
  code: string;
  name: string;
  type: string | null;
  address: string | null;
  timeZone: string;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ZoneRef {
  id: string;
  code: string;
  name: string;
  locationDescription: string | null;
}

export interface EquipmentRef {
  id: string;
  code: string;
  name: string;
  type: EquipmentType;
}

export interface DeviceRef {
  id: string;
  deviceCode: string;
  name: string;
}

export interface DashboardTotals {
  todayLiters: number;
  monthLiters: number;
  todayCostPhp: number | null;
  monthCostPhp: number | null;
  ratePerM3: number | null;
}

export interface ZoneTile {
  zone: ZoneRef;
  flowLpm: number | null;
  todayLiters: number;
  lastReadingAt: string | null;
  stale: boolean;
  quietHoursActive: boolean;
  openAlerts: number;
}

export interface TankTile {
  equipment: EquipmentRef;
  levelPct: number | null;
  volumeLiters: number | null;
  capacityLiters: number | null;
  state: TankState | null;
  lastReadingAt: string | null;
  stale: boolean;
}

export interface PumpTile {
  equipment: EquipmentRef;
  status: PumpStatus;
  amps: number | null;
  runSecondsToday: number;
  runningSince: string | null;
  lastReadingAt: string | null;
}

export interface DeviceTile {
  id: string;
  deviceCode: string;
  name: string;
  status: DeviceStatus;
  lastSeenAt: string | null;
  rssi: number | null;
  staleChannels: string[];
}

export interface AlertCounts {
  open: number;
  high: number;
  medium: number;
  low: number;
}

export interface AlertSummary {
  id: string;
  alertNo: string;
  facilityId: string;
  type: string;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  zone: ZoneRef | null;
  equipment: EquipmentRef | null;
  device: DeviceRef | null;
  startedAt: string;
  lastSeenAt: string;
  occurrenceCount: number;
  litersDuringAlert: number | null;
  workOrderId: string | null;
  acknowledgedAt: string | null;
  closedAt: string | null;
}

export interface SuspectedLeakZone {
  zone: ZoneRef;
  highestSeverity: AlertSeverity;
  since: string;
  alerts: AlertSummary[];
}

/**
 * Placeholder shape for future Work Orders backend integration
 * (currently `recentWorkOrders` is returned as `[]` by GET /api/facilities/{id}/dashboard).
 */
export interface WorkOrderPlaceholder {
  id: string;
  workOrderNo: string;
  title: string;
  status: string;
  assigneeName?: string;
  updatedAt?: string;
}

export interface DashboardDto {
  facilityId: string;
  timeZone: string;
  asOf: string;
  totals: DashboardTotals;
  zones: ZoneTile[];
  tanks: TankTile[];
  pumps: PumpTile[];
  devices: DeviceTile[];
  alerts: AlertCounts;
  suspectedLeaks: SuspectedLeakZone[];
  recentWorkOrders: WorkOrderPlaceholder[];
}

export interface FlowPoint {
  t: string;
  liters: number;
  avgFlowLpm: number;
  maxFlowLpm: number;
}

export interface FlowSeries {
  zoneId: string;
  from: string;
  to: string;
  bucket: string;
  points: FlowPoint[];
}
