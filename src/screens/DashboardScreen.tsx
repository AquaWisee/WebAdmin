import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { FlowChart, ZoneSeriesItem } from '../components/FlowChart';
import { SidebarRouteId } from '../navigation/sidebarItems';
import { ApiRequestError, AuthContext } from '../services/authApi';
import {
  fetchActiveAlerts,
  fetchDashboard,
  fetchZoneFlowSeries,
} from '../services/dashboardApi';
import {
  AlertSeverity,
  AlertSummary,
  DashboardDto,
  DeviceStatus,
  FacilityDto,
  PumpStatus,
  TankState,
} from '../types/dashboard';

interface DashboardScreenProps {
  auth: AuthContext;
  facility: FacilityDto | null;
  onNavigate: (route: SidebarRouteId) => void;
  onOpenAlertCountChange: (count: number) => void;
  onOpenMenu?: () => void;
  showMenuButton?: boolean;
}

const ZONE_COLORS = ['#0284C7', '#EA580C', '#0D9488', '#7C3AED', '#DB2777'];
const REFRESH_INTERVAL_MS = 15_000;

function formatNumber(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatPhp(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `₱${n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTimeAgo(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return 'No readings yet';
  const diffS = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffS < 5) return 'just now';
  if (diffS < 60) return `${diffS} s ago`;
  const diffM = Math.floor(diffS / 60);
  if (diffM < 60) return `${diffM} min ago`;
  const diffH = Math.floor(diffM / 60);
  if (diffH < 24) return `${diffH} h ago`;
  return new Date(iso).toLocaleDateString();
}

function formatDurationSeconds(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '0 min';
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

function formatClock(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function severityStyle(sev: AlertSeverity) {
  switch (sev) {
    case 'HIGH':
      return { bg: '#FEE2E2', text: '#B91C1C', dot: '#DC2626' };
    case 'MEDIUM':
      return { bg: '#FEF3C7', text: '#B45309', dot: '#D97706' };
    default:
      return { bg: '#E0F2FE', text: '#0369A1', dot: '#0284C7' };
  }
}

function tankBadgeStyle(state: TankState | null) {
  switch (state) {
    case 'CRITICAL':
      return { bg: '#FEE2E2', text: '#B91C1C', fill: '#EF4444' };
    case 'LOW':
      return { bg: '#FEF3C7', text: '#B45309', fill: '#F59E0B' };
    default:
      return { bg: '#DCFCE7', text: '#15803D', fill: '#0284C7' };
  }
}

function deviceBadgeStyle(status: DeviceStatus) {
  switch (status) {
    case 'ONLINE':
      return { bg: '#DCFCE7', text: '#15803D', label: 'ONLINE' };
    case 'STALE':
      return { bg: '#FEF3C7', text: '#B45309', label: 'STALE' };
    default:
      return { bg: '#FEE2E2', text: '#B91C1C', label: 'OFFLINE' };
  }
}

function pumpBadgeStyle(status: PumpStatus) {
  switch (status) {
    case 'RUNNING':
      return { bg: '#DCFCE7', text: '#15803D', label: 'RUNNING' };
    case 'STOPPED':
      return { bg: '#F1F5F9', text: '#475569', label: 'STOPPED' };
    default:
      return { bg: '#FEF3C7', text: '#B45309', label: 'UNKNOWN' };
  }
}

export function DashboardScreen({
  auth,
  facility,
  onNavigate,
  onOpenAlertCountChange,
  onOpenMenu,
  showMenuButton,
}: DashboardScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;
  const isMedium = width >= 760;

  const [dashboard, setDashboard] = useState<DashboardDto | null>(null);
  const [alerts, setAlerts] = useState<AlertSummary[]>([]);
  const [zoneSeries, setZoneSeries] = useState<ZoneSeriesItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [seriesLoading, setSeriesLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number>(Date.now());
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const loadData = useCallback(
    async (silent = false) => {
      if (!facility) return;
      if (!silent) setLoading(true);
      setError(null);

      try {
        const [dash, activeAlerts] = await Promise.all([
          fetchDashboard(facility.id, auth),
          fetchActiveAlerts(facility.id, auth, 6),
        ]);

        setDashboard(dash);
        setAlerts(activeAlerts);
        onOpenAlertCountChange(dash.alerts.open);
        setLastUpdatedAt(Date.now());

        if (dash.zones.length > 0) {
          if (!silent) setSeriesLoading(true);
          const seriesResults = await Promise.allSettled(
            dash.zones.map(async (z, idx): Promise<ZoneSeriesItem> => ({
              zoneId: z.zone.id,
              zoneName: z.zone.name,
              color: ZONE_COLORS[idx % ZONE_COLORS.length],
              series: await fetchZoneFlowSeries(z.zone.id, auth),
            }))
          );
          setZoneSeries(
            seriesResults
              .filter(
                (r): r is PromiseFulfilledResult<ZoneSeriesItem> =>
                  r.status === 'fulfilled'
              )
              .map((r) => r.value)
          );
          setSeriesLoading(false);
        } else {
          setZoneSeries([]);
        }
      } catch (err) {
        setError(
          err instanceof ApiRequestError
            ? err.message
            : 'Unable to load dashboard data.'
        );
      } finally {
        setLoading(false);
      }
    },
    [auth, facility, onOpenAlertCountChange]
  );

  useEffect(() => {
    setDashboard(null);
    setAlerts([]);
    setZoneSeries([]);
    if (facility) {
      loadData(false);
    }
  }, [facility, loadData]);

  useEffect(() => {
    if (!facility) return;
    const poll = setInterval(() => {
      loadData(true);
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(poll);
  }, [facility, loadData]);

  useEffect(() => {
    const ticker = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(ticker);
  }, []);

  const updatedSecondsAgo = Math.max(
    0,
    Math.floor((nowMs - lastUpdatedAt) / 1000)
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredZones = useMemo(() => {
    if (!dashboard) return [];
    if (!normalizedQuery) return dashboard.zones;
    return dashboard.zones.filter(
      (z) =>
        z.zone.name.toLowerCase().includes(normalizedQuery) ||
        z.zone.code.toLowerCase().includes(normalizedQuery) ||
        (z.zone.locationDescription ?? '').toLowerCase().includes(normalizedQuery)
    );
  }, [dashboard, normalizedQuery]);

  const filteredAlerts = useMemo(() => {
    if (!normalizedQuery) return alerts;
    return alerts.filter(
      (a) =>
        a.title.toLowerCase().includes(normalizedQuery) ||
        a.alertNo.toLowerCase().includes(normalizedQuery) ||
        (a.zone?.name ?? '').toLowerCase().includes(normalizedQuery) ||
        (a.equipment?.name ?? '').toLowerCase().includes(normalizedQuery)
    );
  }, [alerts, normalizedQuery]);

  const headerDateText = useMemo(() => {
    const d = dashboard?.asOf ? new Date(dashboard.asOf) : new Date();
    return d.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }, [dashboard?.asOf]);

  if (!facility) {
    return (
      <View style={styles.emptyFacilityRoot}>
        <Text style={styles.emptyFacilityTitle}>No facilities available</Text>
        <Text style={styles.emptyFacilitySub}>
          Your account is not assigned to any facility yet. Contact an administrator.
        </Text>
      </View>
    );
  }

  const tank = dashboard?.tanks[0] ?? null;
  const pump = dashboard?.pumps[0] ?? null;
  const onlineDevices =
    dashboard?.devices.filter((d) => d.status === 'ONLINE').length ?? 0;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          {showMenuButton && onOpenMenu ? (
            <Pressable style={styles.menuBtn} onPress={onOpenMenu}>
              <Text style={styles.menuBtnText}>☰</Text>
            </Pressable>
          ) : null}
          <View>
            <Text style={styles.pageTitle}>Dashboard</Text>
            <Text style={styles.pageSubtitle}>
              {facility.name} · {headerDateText}
            </Text>
          </View>
        </View>

        <View style={styles.topBarRight}>
          <Pressable
            style={styles.livePill}
            onPress={() => loadData(false)}
            accessibilityRole="button"
          >
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>
              Live · updated {updatedSecondsAgo} s ago
            </Text>
          </Pressable>

          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search zones, alerts, work orders"
            placeholderTextColor="#94A3B8"
          />

          <Pressable
            style={styles.bellBtn}
            onPress={() => onNavigate('alerts')}
            accessibilityRole="button"
            accessibilityLabel="View alerts"
          >
            <Text style={styles.bellIcon}>🔔</Text>
            {dashboard && dashboard.alerts.open > 0 ? (
              <View style={styles.bellDot} />
            ) : null}
          </Pressable>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{error}</Text>
          <Pressable onPress={() => loadData(false)} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && !dashboard ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color="#0E7490" />
          <Text style={styles.loadingText}>Loading facility telemetry...</Text>
        </View>
      ) : null}

      {dashboard ? (
        <>
          {/* Row 1: 4 KPI Cards */}
          <View style={[styles.kpiGrid, !isMedium && styles.stackColumn]}>
            <View style={styles.kpiCard}>
              <View style={styles.kpiHeader}>
                <Text style={styles.kpiLabel}>Water used today</Text>
                <Text style={styles.kpiIcon}>💧</Text>
              </View>
              <Text style={styles.kpiValue}>
                {formatNumber(dashboard.totals.todayLiters, 0)}{' '}
                <Text style={styles.kpiUnit}>L</Text>
              </Text>
              <Text style={styles.kpiMeta}>
                {formatNumber(dashboard.totals.todayLiters / 1000, 2)} m³ recorded today
              </Text>
            </View>

            <View style={styles.kpiCard}>
              <View style={styles.kpiHeader}>
                <Text style={styles.kpiLabel}>Estimated cost today</Text>
                <Text style={styles.kpiIcon}>▤</Text>
              </View>
              <Text style={styles.kpiValue}>
                {formatPhp(dashboard.totals.todayCostPhp)}
              </Text>
              <Text style={styles.kpiMeta}>
                {dashboard.totals.ratePerM3 !== null
                  ? `At ₱${formatNumber(dashboard.totals.ratePerM3, 2)} / m³ · estimate`
                  : 'No active water rate configured'}
              </Text>
            </View>

            <View style={styles.kpiCard}>
              <View style={styles.kpiHeader}>
                <Text style={styles.kpiLabel}>Estimated cost this month</Text>
                <Text style={styles.kpiIcon}>📅</Text>
              </View>
              <Text style={styles.kpiValue}>
                {formatPhp(dashboard.totals.monthCostPhp)}
              </Text>
              <Text style={styles.kpiMeta}>
                {formatNumber(dashboard.totals.monthLiters, 0)} L recorded month-to-date
              </Text>
            </View>

            <Pressable
              style={styles.kpiCard}
              onPress={() => onNavigate('alerts')}
            >
              <View style={styles.kpiHeader}>
                <Text style={styles.kpiLabel}>Active alerts</Text>
                <Text style={styles.kpiIcon}>🔔</Text>
              </View>
              <Text style={styles.kpiValue}>
                {dashboard.alerts.open}{' '}
                <Text style={styles.kpiUnit}>open</Text>
              </Text>
              <Text style={styles.kpiMeta}>
                {dashboard.alerts.high} high · {dashboard.alerts.medium} medium ·{' '}
                {dashboard.alerts.low} low
              </Text>
            </Pressable>
          </View>

          {/* Row 2: Zone Flow (Left) + Active Alerts (Right) */}
          <View style={[styles.midRow, !isWide && styles.stackColumn]}>
            {/* Zone Flow Card */}
            <View style={[styles.card, isWide ? styles.zoneCardWide : styles.fullWidth]}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.cardTitle}>Zone flow</Text>
                  <Text style={styles.cardSub}>
                    Current flow rate and use today · updates live
                  </Text>
                </View>
                <View style={styles.legendRow}>
                  {dashboard.zones.map((z, idx) => (
                    <View key={z.zone.id} style={styles.legendItem}>
                      <View
                        style={[
                          styles.legendDot,
                          {
                            backgroundColor:
                              ZONE_COLORS[idx % ZONE_COLORS.length],
                          },
                        ]}
                      />
                      <Text style={styles.legendText}>{z.zone.name}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {filteredZones.length === 0 ? (
                <View style={styles.emptyInline}>
                  <Text style={styles.emptyInlineText}>
                    No zones match your filter.
                  </Text>
                </View>
              ) : (
                <View style={[styles.zoneGrid, !isMedium && styles.stackColumn]}>
                  {filteredZones.map((z) => {
                    const hasLeak =
                      z.openAlerts > 0 ||
                      dashboard.suspectedLeaks.some(
                        (s) => s.zone.id === z.zone.id
                      );
                    return (
                      <View
                        key={z.zone.id}
                        style={[
                          styles.zoneTile,
                          hasLeak && styles.zoneTileWarn,
                        ]}
                      >
                        <View style={styles.zoneTileTop}>
                          <Text style={styles.zoneName} numberOfLines={1}>
                            {z.zone.name}
                          </Text>
                          <View
                            style={[
                              styles.pill,
                              {
                                backgroundColor: hasLeak
                                  ? '#FEF3C7'
                                  : '#DCFCE7',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.pillText,
                                { color: hasLeak ? '#B45309' : '#15803D' },
                              ]}
                            >
                              {hasLeak ? 'Possible leak' : 'Normal'}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.zoneFlowVal}>
                          {z.flowLpm !== null ? formatNumber(z.flowLpm, 1) : '—'}{' '}
                          <Text style={styles.zoneFlowUnit}>L/min</Text>
                        </Text>

                        <Text style={styles.zoneMeta} numberOfLines={2}>
                          {formatNumber(z.todayLiters, 0)} L today
                          {z.zone.locationDescription
                            ? ` · ${z.zone.locationDescription}`
                            : ''}
                          {z.quietHoursActive ? ' · Quiet hours active' : ''}
                        </Text>

                        <Text style={styles.zoneTimestamp}>
                          {z.stale
                            ? `Stale · ${formatTimeAgo(z.lastReadingAt, nowMs)}`
                            : `Last reading ${formatTimeAgo(z.lastReadingAt, nowMs)}`}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}

              <Text style={styles.chartLabel}>LAST 2 HOURS · L/MIN</Text>
              <FlowChart items={zoneSeries} loading={seriesLoading} />
            </View>

            {/* Active Alerts Card */}
            <View style={[styles.card, isWide ? styles.alertsCardSide : styles.fullWidth]}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.cardTitle}>Active alerts</Text>
                  <Text style={styles.cardSub}>Newest first</Text>
                </View>
                <Pressable onPress={() => onNavigate('alerts')}>
                  <Text style={styles.linkText}>View all</Text>
                </Pressable>
              </View>

              {filteredAlerts.length === 0 ? (
                <View style={styles.emptyInline}>
                  <Text style={styles.emptyInlineText}>
                    No active alerts for this facility.
                  </Text>
                </View>
              ) : (
                <View style={styles.alertList}>
                  {filteredAlerts.map((a) => {
                    const sev = severityStyle(a.severity);
                    return (
                      <View
                        key={a.id}
                        style={[
                          styles.alertItem,
                          a.severity === 'HIGH' && styles.alertItemHigh,
                        ]}
                      >
                        <View style={styles.alertTopRow}>
                          <View
                            style={[
                              styles.pill,
                              { backgroundColor: sev.bg },
                            ]}
                          >
                            <Text
                              style={[styles.pillText, { color: sev.text }]}
                            >
                              {a.severity}
                            </Text>
                          </View>
                          <Text style={styles.alertNo}>{a.alertNo}</Text>
                        </View>
                        <Text style={styles.alertTitle} numberOfLines={2}>
                          {a.title}
                        </Text>
                        <Text style={styles.alertMeta} numberOfLines={2}>
                          {[a.zone?.name, a.equipment?.name]
                            .filter(Boolean)
                            .join(' · ') || facility.name}
                          {' · '}
                          {formatTimeAgo(a.startedAt, nowMs)} ·{' '}
                          {a.status.replace('_', ' ')}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* Row 3: Tank & Pump | Device Status | Recent Work Orders (Placeholder) */}
          <View style={[styles.bottomRow, !isWide && styles.stackColumn]}>
            {/* Tank & Pump */}
            <View style={[styles.card, styles.bottomCard]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Tank & pump</Text>
                {tank?.state ? (
                  <View
                    style={[
                      styles.pill,
                      { backgroundColor: tankBadgeStyle(tank.state).bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: tankBadgeStyle(tank.state).text },
                      ]}
                    >
                      {tank.state}
                    </Text>
                  </View>
                ) : null}
              </View>

              {tank ? (
                <View style={styles.tankSection}>
                  <View style={styles.tankGaugeBox}>
                    <View
                      style={[
                        styles.tankFill,
                        {
                          height: `${Math.min(
                            100,
                            Math.max(4, tank.levelPct ?? 0)
                          )}%`,
                          backgroundColor: tankBadgeStyle(tank.state).fill,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.tankMetaCol}>
                    <Text style={styles.equipName}>
                      {tank.equipment.code} · {tank.equipment.name}
                    </Text>
                    <Text style={styles.tankPct}>
                      {tank.levelPct !== null
                        ? `${Math.round(tank.levelPct)}%`
                        : '—'}{' '}
                      <Text style={styles.tankVol}>
                        {tank.volumeLiters !== null &&
                        tank.capacityLiters !== null
                          ? `${formatNumber(tank.volumeLiters, 0)} / ${formatNumber(
                              tank.capacityLiters,
                              0
                            )} L`
                          : ''}
                      </Text>
                    </Text>
                    <Text style={styles.equipSub}>
                      Updated {formatTimeAgo(tank.lastReadingAt, nowMs)}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.emptyInlineText}>No tank configured.</Text>
              )}

              <View style={styles.divider} />

              {pump ? (
                <View style={styles.pumpSection}>
                  <View style={styles.pumpHeader}>
                    <Text style={styles.equipName}>
                      ⚡ {pump.equipment.code} · {pump.equipment.name}
                    </Text>
                    <View
                      style={[
                        styles.pill,
                        { backgroundColor: pumpBadgeStyle(pump.status).bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: pumpBadgeStyle(pump.status).text },
                        ]}
                      >
                        {pumpBadgeStyle(pump.status).label}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvLabel}>Current draw</Text>
                    <Text style={styles.kvVal}>
                      {pump.amps !== null ? `${formatNumber(pump.amps, 2)} A` : '—'}
                    </Text>
                  </View>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvLabel}>Run time today</Text>
                    <Text style={styles.kvVal}>
                      {formatDurationSeconds(pump.runSecondsToday)}
                    </Text>
                  </View>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvLabel}>Starts in last hour</Text>
                    <Text style={styles.kvPlaceholder}>— (pending)</Text>
                  </View>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvLabel}>Last start</Text>
                    <Text style={styles.kvVal}>{formatClock(pump.runningSince)}</Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.emptyInlineText}>No pump configured.</Text>
              )}
            </View>

            {/* Device Status */}
            <View style={[styles.card, styles.bottomCard]}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.cardTitle}>Device status</Text>
                  <Text style={styles.cardSub}>
                    Offline after 2 missed heartbeats (60 s)
                  </Text>
                </View>
              </View>

              {dashboard.devices.length === 0 ? (
                <Text style={styles.emptyInlineText}>
                  No monitoring nodes registered.
                </Text>
              ) : (
                <View style={styles.deviceList}>
                  {dashboard.devices.map((d) => {
                    const badge = deviceBadgeStyle(d.status);
                    return (
                      <View key={d.id} style={styles.deviceItem}>
                        <View style={styles.deviceTop}>
                          <Text style={styles.deviceCode}>
                            {d.deviceCode} · {d.name}
                          </Text>
                          <View
                            style={[
                              styles.pill,
                              { backgroundColor: badge.bg },
                            ]}
                          >
                            <Text
                              style={[styles.pillText, { color: badge.text }]}
                            >
                              {badge.label}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.deviceMeta}>
                          Last seen {formatTimeAgo(d.lastSeenAt, nowMs)}
                          {d.rssi !== null ? ` · RSSI ${d.rssi} dBm` : ''}
                        </Text>
                        {d.staleChannels.length > 0 ? (
                          <Text style={styles.deviceStale}>
                            Stale channels: {d.staleChannels.join(', ')}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}

              <Text style={styles.deviceFooter}>
                ● {onlineDevices} of {dashboard.devices.length} nodes online
              </Text>
            </View>

            {/* Recent Work Orders (Placeholder for future backend module) */}
            <View style={[styles.card, styles.bottomCard]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Recent work orders</Text>
                <Pressable onPress={() => onNavigate('work-orders')}>
                  <Text style={styles.linkText}>History</Text>
                </Pressable>
              </View>

              {dashboard.recentWorkOrders.length > 0 ? (
                <View style={styles.deviceList}>
                  {dashboard.recentWorkOrders.map((wo) => (
                    <View key={wo.id} style={styles.deviceItem}>
                      <View style={styles.deviceTop}>
                        <Text style={styles.deviceCode}>{wo.workOrderNo}</Text>
                        <View style={[styles.pill, { backgroundColor: '#DBEAFE' }]}>
                          <Text style={[styles.pillText, { color: '#1D4ED8' }]}>
                            {wo.status}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.alertTitle}>{wo.title}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.placeholderBox}>
                  <Text style={styles.placeholderBadge}>PLACEHOLDER</Text>
                  <Text style={styles.placeholderTitle}>
                    Work orders not yet connected
                  </Text>
                  <Text style={styles.placeholderText}>
                    The backend currently returns an empty `recentWorkOrders` list.
                    Once the Work Orders module is implemented, recent inspections
                    and repairs will render here automatically.
                  </Text>
                </View>
              )}
            </View>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F4F7FA',
  },
  content: {
    padding: 24,
    gap: 18,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtnText: {
    fontSize: 18,
    color: '#0F172A',
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
  },
  pageSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  liveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#047857',
  },
  searchInput: {
    height: 36,
    width: 220,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 12,
    color: '#0F172A',
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellIcon: {
    fontSize: 15,
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorBannerText: {
    color: '#B91C1C',
    fontSize: 13,
    flex: 1,
  },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#DC2626',
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingState: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 13,
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 14,
  },
  stackColumn: {
    flexDirection: 'column',
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  kpiIcon: {
    fontSize: 14,
    color: '#0E7490',
  },
  kpiValue: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0F172A',
  },
  kpiUnit: {
    fontSize: 15,
    fontWeight: '500',
    color: '#64748B',
  },
  kpiMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
  },
  midRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'stretch',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
  },
  zoneCardWide: {
    flex: 1.8,
  },
  alertsCardSide: {
    flex: 1,
  },
  fullWidth: {
    width: '100%',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: '#475569',
  },
  zoneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  zoneTile: {
    flex: 1,
    minWidth: 170,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
  },
  zoneTileWarn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  zoneTileTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  zoneName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  zoneFlowVal: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
  },
  zoneFlowUnit: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  zoneMeta: {
    fontSize: 11,
    color: '#475569',
    marginTop: 4,
  },
  zoneTimestamp: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 6,
  },
  chartLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: '#64748B',
    marginTop: 16,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0E7490',
  },
  alertList: {
    gap: 10,
  },
  alertItem: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 11,
    gap: 4,
  },
  alertItemHigh: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FECACA',
  },
  alertTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  alertNo: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 2,
  },
  alertMeta: {
    fontSize: 11,
    color: '#64748B',
  },
  bottomRow: {
    flexDirection: 'row',
    gap: 14,
  },
  bottomCard: {
    flex: 1,
  },
  tankSection: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  tankGaugeBox: {
    width: 56,
    height: 76,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  tankFill: {
    width: '100%',
  },
  tankMetaCol: {
    flex: 1,
    gap: 3,
  },
  equipName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  tankPct: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
  },
  tankVol: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  equipSub: {
    fontSize: 11,
    color: '#64748B',
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 14,
  },
  pumpSection: {
    gap: 7,
  },
  pumpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kvLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  kvVal: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  kvPlaceholder: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  deviceList: {
    gap: 10,
  },
  deviceItem: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  deviceTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  deviceCode: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  deviceMeta: {
    fontSize: 11,
    color: '#64748B',
  },
  deviceStale: {
    fontSize: 11,
    color: '#B45309',
    fontWeight: '600',
  },
  deviceFooter: {
    fontSize: 11,
    color: '#15803D',
    fontWeight: '600',
    marginTop: 12,
  },
  placeholderBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 16,
    gap: 6,
  },
  placeholderBadge: {
    alignSelf: 'flex-start',
    fontSize: 10,
    fontWeight: '700',
    color: '#0E7490',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  placeholderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
  },
  placeholderText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
  emptyInline: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyInlineText: {
    fontSize: 12,
    color: '#64748B',
  },
  emptyFacilityRoot: {
    flex: 1,
    backgroundColor: '#F4F7FA',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyFacilityTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyFacilitySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
});
