import { AuthContext, apiGet, apiRequest } from './authApi';
import {
  AlertDetail,
  ChannelDto,
  ChannelType,
  ConsumptionPeriod,
  CreateUserRequest,
  DeviceDto,
  EquipmentDto,
  EquipmentRequest,
  EquipmentRulesDto,
  EquipmentSeries,
  FacilityRequest,
  LatestReadings,
  RuleInput,
  UpdateUserRequest,
  UserDto,
  ZoneConsumption,
  ZoneDto,
  ZoneRequest,
  ZoneRulesDto,
} from '../types/admin';
import {
  AlertSeverity,
  AlertStatus,
  AlertSummary,
  FacilityDto,
  FlowSeries,
  PagedResponse,
} from '../types/dashboard';

// ---- Facilities & Zones ----
export function createFacility(
  req: FacilityRequest,
  auth: AuthContext
): Promise<FacilityDto> {
  return apiRequest<FacilityDto>('/api/facilities', auth, {
    method: 'POST',
    body: req,
  });
}

export function updateFacility(
  id: string,
  req: FacilityRequest,
  auth: AuthContext
): Promise<FacilityDto> {
  return apiRequest<FacilityDto>(`/api/facilities/${id}`, auth, {
    method: 'PUT',
    body: req,
  });
}

export function fetchFacilityZones(
  facilityId: string,
  auth: AuthContext
): Promise<ZoneDto[]> {
  return apiGet<ZoneDto[]>(`/api/facilities/${facilityId}/zones`, auth);
}

export function createZone(
  facilityId: string,
  req: ZoneRequest,
  auth: AuthContext
): Promise<ZoneDto> {
  return apiRequest<ZoneDto>(`/api/facilities/${facilityId}/zones`, auth, {
    method: 'POST',
    body: req,
  });
}

export function updateZone(
  zoneId: string,
  req: ZoneRequest,
  auth: AuthContext
): Promise<ZoneDto> {
  return apiRequest<ZoneDto>(`/api/zones/${zoneId}`, auth, {
    method: 'PUT',
    body: req,
  });
}

// ---- Readings & Consumption ----
export function fetchZoneConsumption(
  zoneId: string,
  period: ConsumptionPeriod,
  auth: AuthContext
): Promise<ZoneConsumption> {
  return apiGet<ZoneConsumption>(
    `/api/zones/${zoneId}/consumption?period=${period}`,
    auth
  );
}

export function fetchZoneReadingsRange(
  zoneId: string,
  fromIso: string,
  toIso: string,
  bucket: 'RAW' | 'MINUTE' | 'HOUR' | 'DAY',
  auth: AuthContext
): Promise<FlowSeries> {
  const qs = `from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(
    toIso
  )}&bucket=${bucket}`;
  return apiGet<FlowSeries>(`/api/zones/${zoneId}/readings?${qs}`, auth);
}

export function fetchZoneLatestReadings(
  zoneId: string,
  auth: AuthContext
): Promise<LatestReadings> {
  return apiGet<LatestReadings>(`/api/zones/${zoneId}/readings/latest`, auth);
}

// ---- Equipment ----
export async function fetchFacilityEquipment(
  facilityId: string,
  auth: AuthContext
): Promise<EquipmentDto[]> {
  const res = await apiGet<PagedResponse<EquipmentDto>>(
    `/api/equipment?facilityId=${encodeURIComponent(facilityId)}&pageSize=100`,
    auth
  );
  return res.items;
}

export function createEquipment(
  req: EquipmentRequest,
  auth: AuthContext
): Promise<EquipmentDto> {
  return apiRequest<EquipmentDto>('/api/equipment', auth, {
    method: 'POST',
    body: req,
  });
}

export function updateEquipment(
  id: string,
  req: EquipmentRequest,
  auth: AuthContext
): Promise<EquipmentDto> {
  return apiRequest<EquipmentDto>(`/api/equipment/${id}`, auth, {
    method: 'PUT',
    body: req,
  });
}

export function fetchEquipmentLatest(
  equipmentId: string,
  auth: AuthContext
): Promise<LatestReadings> {
  return apiGet<LatestReadings>(
    `/api/equipment/${equipmentId}/readings/latest`,
    auth
  );
}

export function fetchEquipmentSeries(
  equipmentId: string,
  fromIso: string,
  toIso: string,
  bucket: 'MINUTE' | 'HOUR' | 'DAY',
  auth: AuthContext
): Promise<EquipmentSeries> {
  const qs = `from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(
    toIso
  )}&bucket=${bucket}`;
  return apiGet<EquipmentSeries>(`/api/equipment/${equipmentId}/readings?${qs}`, auth);
}

// ---- Alerts ----
export interface AlertsQuery {
  facilityId: string;
  statuses?: AlertStatus[];
  severity?: AlertSeverity | '';
  type?: string;
  zoneId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export function fetchAlerts(
  query: AlertsQuery,
  auth: AuthContext
): Promise<PagedResponse<AlertSummary>> {
  const params = new URLSearchParams();
  params.set('facilityId', query.facilityId);
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 20));
  params.set('sort', '-startedAt');
  if (query.statuses) {
    for (const s of query.statuses) params.append('status', s);
  }
  if (query.severity) params.set('severity', query.severity);
  if (query.type) params.set('type', query.type);
  if (query.zoneId) params.set('zoneId', query.zoneId);
  if (query.q?.trim()) params.set('q', query.q.trim());

  return apiGet<PagedResponse<AlertSummary>>(`/api/alerts?${params.toString()}`, auth);
}

export function fetchAlertDetail(
  id: string,
  auth: AuthContext
): Promise<AlertDetail> {
  return apiGet<AlertDetail>(`/api/alerts/${id}`, auth);
}

export function acknowledgeAlert(
  id: string,
  auth: AuthContext
): Promise<AlertSummary> {
  return apiRequest<AlertSummary>(`/api/alerts/${id}/acknowledge`, auth, {
    method: 'POST',
  });
}

export function dismissAlert(
  id: string,
  reason: string,
  auth: AuthContext
): Promise<AlertSummary> {
  return apiRequest<AlertSummary>(`/api/alerts/${id}/dismiss`, auth, {
    method: 'POST',
    body: { reason },
  });
}

export function resolveAlert(
  id: string,
  note: string | null,
  auth: AuthContext
): Promise<AlertSummary> {
  return apiRequest<AlertSummary>(`/api/alerts/${id}/resolve`, auth, {
    method: 'POST',
    body: { note },
  });
}

// ---- Rules ----
export function fetchZoneRules(
  zoneId: string,
  auth: AuthContext
): Promise<ZoneRulesDto> {
  return apiGet<ZoneRulesDto>(`/api/zones/${zoneId}/rules`, auth);
}

export function updateZoneRules(
  zoneId: string,
  payload: {
    quietHoursStart: string | null;
    quietHoursEnd: string | null;
    dailyLimitLiters: number | null;
    rules: RuleInput[];
  },
  auth: AuthContext
): Promise<ZoneRulesDto> {
  return apiRequest<ZoneRulesDto>(`/api/zones/${zoneId}/rules`, auth, {
    method: 'PUT',
    body: payload,
  });
}

export function fetchEquipmentRules(
  equipmentId: string,
  auth: AuthContext
): Promise<EquipmentRulesDto> {
  return apiGet<EquipmentRulesDto>(`/api/equipment/${equipmentId}/rules`, auth);
}

export function updateEquipmentRules(
  equipmentId: string,
  rules: RuleInput[],
  auth: AuthContext
): Promise<EquipmentRulesDto> {
  return apiRequest<EquipmentRulesDto>(`/api/equipment/${equipmentId}/rules`, auth, {
    method: 'PUT',
    body: { rules },
  });
}

// ---- Devices ----
export function fetchDevices(
  facilityId: string | null,
  auth: AuthContext
): Promise<DeviceDto[]> {
  const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : '';
  return apiGet<DeviceDto[]>(`/api/devices${qs}`, auth);
}

export function createDevice(
  req: { facilityId: string; deviceCode: string; name: string },
  auth: AuthContext
): Promise<DeviceDto> {
  return apiRequest<DeviceDto>('/api/devices', auth, {
    method: 'POST',
    body: req,
  });
}

export function updateDevice(
  id: string,
  name: string,
  auth: AuthContext
): Promise<DeviceDto> {
  return apiRequest<DeviceDto>(`/api/devices/${id}`, auth, {
    method: 'PUT',
    body: { name },
  });
}

export function createChannel(
  deviceId: string,
  req: {
    channelKey: string;
    type: ChannelType;
    model: string | null;
    zoneId: string | null;
    equipmentId: string | null;
    locationDescription: string | null;
  },
  auth: AuthContext
): Promise<ChannelDto> {
  return apiRequest<ChannelDto>(`/api/devices/${deviceId}/channels`, auth, {
    method: 'POST',
    body: req,
  });
}

// ---- Users ----
export function fetchUsers(
  params: { q?: string; role?: string; status?: string; page?: number; pageSize?: number },
  auth: AuthContext
): Promise<PagedResponse<UserDto>> {
  const qs = new URLSearchParams();
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 50));
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.role) qs.set('role', params.role);
  if (params.status) qs.set('status', params.status);
  return apiGet<PagedResponse<UserDto>>(`/api/users?${qs.toString()}`, auth);
}

export function createUser(
  req: CreateUserRequest,
  auth: AuthContext
): Promise<UserDto> {
  return apiRequest<UserDto>('/api/users', auth, {
    method: 'POST',
    body: req,
  });
}

export function updateUser(
  id: string,
  req: UpdateUserRequest,
  auth: AuthContext
): Promise<UserDto> {
  return apiRequest<UserDto>(`/api/users/${id}`, auth, {
    method: 'PUT',
    body: req,
  });
}

export function deactivateUser(id: string, auth: AuthContext): Promise<void> {
  return apiRequest<void>(`/api/users/${id}/deactivate`, auth, { method: 'POST' });
}

export function reactivateUser(id: string, auth: AuthContext): Promise<void> {
  return apiRequest<void>(`/api/users/${id}/reactivate`, auth, { method: 'POST' });
}
