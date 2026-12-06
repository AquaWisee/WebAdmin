import { AuthContext, apiGet } from './authApi';
import {
  AlertSummary,
  DashboardDto,
  FacilityDto,
  FlowSeries,
  PagedResponse,
} from '../types/dashboard';

export async function fetchFacilities(auth: AuthContext): Promise<FacilityDto[]> {
  const res = await apiGet<PagedResponse<FacilityDto>>(
    '/api/facilities?pageSize=100&sort=name',
    auth
  );
  return res.items;
}

export function fetchDashboard(
  facilityId: string,
  auth: AuthContext
): Promise<DashboardDto> {
  return apiGet<DashboardDto>(`/api/facilities/${facilityId}/dashboard`, auth);
}

export async function fetchActiveAlerts(
  facilityId: string,
  auth: AuthContext,
  limit = 5
): Promise<AlertSummary[]> {
  const res = await apiGet<PagedResponse<AlertSummary>>(
    `/api/alerts?facilityId=${encodeURIComponent(
      facilityId
    )}&status=OPEN&status=ACKNOWLEDGED&status=IN_MAINTENANCE&pageSize=${limit}&sort=-startedAt`,
    auth
  );
  return res.items;
}

export function fetchZoneFlowSeries(
  zoneId: string,
  auth: AuthContext
): Promise<FlowSeries> {
  return apiGet<FlowSeries>(`/api/zones/${zoneId}/readings`, auth);
}
