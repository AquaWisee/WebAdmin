import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { PageHeader } from '../components/PageHeader';
import {
  fetchFacilityZones,
  fetchZoneConsumption,
  fetchZoneLatestReadings,
  fetchZoneRules,
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import {
  ConsumptionPeriod,
  ReadingDto,
  ZoneConsumption,
  ZoneDto,
  ZoneRulesDto,
} from '../types/admin';
import { FacilityDto } from '../types/dashboard';

interface ZonesScreenProps {
  auth: AuthContext;
  facility: FacilityDto | null;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

interface ZoneViewModel {
  zone: ZoneDto;
  today: ZoneConsumption | null;
  week: ZoneConsumption | null;
  month: ZoneConsumption | null;
  rules: ZoneRulesDto | null;
  readings: ReadingDto[];
}

const PERIOD_OPTIONS: { id: ConsumptionPeriod; label: string }[] = [
  { id: 'TODAY', label: 'Today' },
  { id: 'WEEK', label: 'This week' },
  { id: 'MONTH', label: 'This month' },
];

export function ZonesScreen({
  auth,
  facility,
  showMenuButton,
  onOpenMenu,
}: ZonesScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [period, setPeriod] = useState<ConsumptionPeriod>('TODAY');
  const [items, setItems] = useState<ZoneViewModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!facility) return;
    setLoading(true);
    setError(null);
    try {
      const zones = await fetchFacilityZones(facility.id, auth);
      const models = await Promise.all(
        zones.map(async (zone): Promise<ZoneViewModel> => {
          const [today, week, month, rules, latest] = await Promise.all([
            fetchZoneConsumption(zone.id, 'TODAY', auth).catch(() => null),
            fetchZoneConsumption(zone.id, 'WEEK', auth).catch(() => null),
            fetchZoneConsumption(zone.id, 'MONTH', auth).catch(() => null),
            fetchZoneRules(zone.id, auth).catch(() => null),
            fetchZoneLatestReadings(zone.id, auth).catch(() => null),
          ]);
          return {
            zone,
            today,
            week,
            month,
            rules,
            readings: latest?.readings ?? [],
          };
        })
      );
      setItems(models);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to load zones.'
      );
    } finally {
      setLoading(false);
    }
  }, [auth, facility]);

  useEffect(() => {
    load();
  }, [load]);

  if (!facility) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.emptyText}>Select a facility to view zones.</Text>
      </View>
    );
  }

  const totalToday = items.reduce((s, x) => s + (x.today?.liters ?? 0), 0);
  const totalWeek = items.reduce((s, x) => s + (x.week?.liters ?? 0), 0);
  const totalMonth = items.reduce((s, x) => s + (x.month?.liters ?? 0), 0);
  const periodTotal =
    period === 'TODAY' ? totalToday : period === 'WEEK' ? totalWeek : totalMonth;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Zones"
        subtitle={`${items.length} monitored zones · consumption, sensors and detection rule status`}
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable style={styles.refreshBtn} onPress={load}>
            <Text style={styles.refreshBtnText}>↻ Refresh</Text>
          </Pressable>
        }
      />

      {/* Period Tabs */}
      <View style={styles.toolbar}>
        <View style={styles.tabGroup}>
          {PERIOD_OPTIONS.map((opt) => {
            const active = opt.id === period;
            return (
              <Pressable
                key={opt.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setPeriod(opt.id)}
              >
                <Text
                  style={[styles.tabBtnText, active && styles.tabBtnTextActive]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading && items.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0E7490" />
        </View>
      ) : null}

      {/* Zone Cards */}
      <View style={[styles.zoneGrid, !isWide && styles.stack]}>
        {items.map(({ zone, today, week, month, rules, readings }) => {
          const flowReading = readings.find((r) => r.channelType === 'FLOW');
          const wetReadings = readings.filter(
            (r) => r.channelType === 'WATER_CONTACT'
          );
          const flowLpm = flowReading?.value ?? today?.currentFlowLpm ?? 0;
          const todayL = today?.liters ?? 0;
          const limit = zone.dailyLimitLiters ?? 0;
          const pct = limit > 0 ? Math.min(100, Math.round((todayL / limit) * 100)) : 0;

          const contRule = rules?.rules.find((r) => r.rule === 'CONTINUOUS_FLOW');
          const afterRule = rules?.rules.find((r) => r.rule === 'AFTER_HOURS_FLOW');
          const highRule = rules?.rules.find((r) => r.rule === 'HIGH_CONSUMPTION');

          return (
            <View key={zone.id} style={styles.zoneCard}>
              <View style={styles.zoneHeader}>
                <View style={styles.zoneTitleWrap}>
                  <Text style={styles.zoneTitle}>{zone.name}</Text>
                  <Text style={styles.zoneSub}>
                    {zone.locationDescription || zone.code}
                    {flowReading ? ` · ${flowReading.deviceCode}/${flowReading.channelKey}` : ''}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: zone.status === 'ACTIVE' ? '#DCFCE7' : '#F1F5F9' },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: zone.status === 'ACTIVE' ? '#15803D' : '#64748B' },
                    ]}
                  >
                    {zone.status === 'ACTIVE' ? 'NORMAL' : 'INACTIVE'}
                  </Text>
                </View>
              </View>

              <Text style={styles.flowVal}>
                {flowLpm.toFixed(1)} <Text style={styles.flowUnit}>L/min now</Text>
              </Text>

              <View style={styles.periodStatsRow}>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Today</Text>
                  <Text style={styles.statVal}>
                    {Math.round(today?.liters ?? 0).toLocaleString()} L
                  </Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>This week</Text>
                  <Text style={styles.statVal}>
                    {Math.round(week?.liters ?? 0).toLocaleString()} L
                  </Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>This month</Text>
                  <Text style={styles.statVal}>
                    {Math.round(month?.liters ?? 0).toLocaleString()} L
                  </Text>
                </View>
              </View>

              {limit > 0 ? (
                <View style={styles.limitWrap}>
                  <View style={styles.limitHeader}>
                    <Text style={styles.limitLabel}>Daily limit</Text>
                    <Text style={styles.limitVal}>
                      {Math.round(todayL)} / {Math.round(limit)} L
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: pct >= 90 ? '#D97706' : '#0E7490',
                        },
                      ]}
                    />
                  </View>
                </View>
              ) : null}

              <Text style={styles.sectionKicker}>DETECTION RULES</Text>
              <View style={styles.ruleList}>
                <View style={styles.ruleRow}>
                  <Text style={styles.ruleName}>
                    Continuous flow · {contRule?.params.minutes ?? 30} min
                  </Text>
                  <Text style={styles.ruleStatus}>
                    {contRule?.enabled ? 'Enabled' : 'Off'}
                  </Text>
                </View>
                <View style={styles.ruleRow}>
                  <Text style={styles.ruleName}>
                    After-hours flow · {afterRule?.params.minutes ?? 5} min
                  </Text>
                  <Text style={styles.ruleStatus}>
                    {afterRule?.enabled ? 'Enabled' : 'Off'}
                  </Text>
                </View>
                <View style={styles.ruleRow}>
                  <Text style={styles.ruleName}>
                    High consumption · {limit > 0 ? `${limit} L/day` : 'No limit'}
                  </Text>
                  <Text style={styles.ruleStatus}>
                    {highRule?.enabled && limit > 0 ? `${pct}% of limit` : 'Off'}
                  </Text>
                </View>
                <View style={styles.ruleRow}>
                  <Text style={styles.ruleName}>Quiet hours</Text>
                  <Text style={styles.ruleStatus}>
                    {zone.quietHoursStart && zone.quietHoursEnd
                      ? `${zone.quietHoursStart}–${zone.quietHoursEnd}`
                      : 'Not set'}
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionKicker}>WATER-CONTACT SENSORS</Text>
              {wetReadings.length === 0 ? (
                <Text style={styles.mutedSmall}>None installed in this zone</Text>
              ) : (
                wetReadings.map((w) => (
                  <View key={w.channelId} style={styles.ruleRow}>
                    <Text style={styles.ruleName}>
                      {w.channelKey} · {w.deviceCode}
                    </Text>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: w.value > 0 ? '#FEE2E2' : '#DCFCE7' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          { color: w.value > 0 ? '#B91C1C' : '#15803D' },
                        ]}
                      >
                        {w.value > 0 ? 'WET' : 'DRY'}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          );
        })}
      </View>

      {/* Consumption Summary Table */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Consumption summary</Text>
        <Text style={styles.cardSub}>
          Totals equal the sum of stored readings ({period.toLowerCase()} focus)
        </Text>

        <View style={styles.tableHeader}>
          <Text style={[styles.th, { flex: 1.5 }]}>Zone</Text>
          <Text style={styles.th}>Today</Text>
          <Text style={styles.th}>Week</Text>
          <Text style={styles.th}>Month</Text>
          <Text style={styles.th}>Share</Text>
        </View>

        {items.map(({ zone, today, week, month }) => {
          const focusVal =
            period === 'TODAY'
              ? today?.liters ?? 0
              : period === 'WEEK'
              ? week?.liters ?? 0
              : month?.liters ?? 0;
          const share =
            periodTotal > 0 ? Math.round((focusVal / periodTotal) * 100) : 0;
          return (
            <View key={zone.id} style={styles.tableRow}>
              <Text style={[styles.tdBold, { flex: 1.5 }]}>{zone.name}</Text>
              <Text style={styles.td}>
                {Math.round(today?.liters ?? 0).toLocaleString()} L
              </Text>
              <Text style={styles.td}>
                {Math.round(week?.liters ?? 0).toLocaleString()} L
              </Text>
              <Text style={styles.td}>
                {Math.round(month?.liters ?? 0).toLocaleString()} L
              </Text>
              <Text style={styles.td}>{share}%</Text>
            </View>
          );
        })}

        <View style={[styles.tableRow, styles.totalRow]}>
          <Text style={[styles.tdBold, { flex: 1.5 }]}>All zones</Text>
          <Text style={styles.tdBold}>
            {Math.round(totalToday).toLocaleString()} L
          </Text>
          <Text style={styles.tdBold}>
            {Math.round(totalWeek).toLocaleString()} L
          </Text>
          <Text style={styles.tdBold}>
            {Math.round(totalMonth).toLocaleString()} L
          </Text>
          <Text style={styles.tdBold}>100%</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F7FA' },
  content: { padding: 24, gap: 16 },
  emptyRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: '#64748B', fontSize: 14 },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  refreshBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tabGroup: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 9,
    padding: 3,
    gap: 2,
  },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 7 },
  tabBtnActive: { backgroundColor: '#FFFFFF' },
  tabBtnText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  tabBtnTextActive: { color: '#0F172A' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 13 },
  loadingWrap: { paddingVertical: 40, alignItems: 'center' },
  zoneGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  stack: { flexDirection: 'column' },
  zoneCard: {
    flex: 1,
    minWidth: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
  },
  zoneHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 10,
  },
  zoneTitleWrap: { flex: 1 },
  zoneTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  zoneSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusPillText: { fontSize: 10, fontWeight: '700' },
  flowVal: { fontSize: 24, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  flowUnit: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  periodStatsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCell: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statLabel: { fontSize: 10, color: '#64748B' },
  statVal: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  limitWrap: { marginBottom: 14 },
  limitHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  limitLabel: { fontSize: 11, color: '#64748B' },
  limitVal: { fontSize: 11, fontWeight: '600', color: '#334155' },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 4 },
  sectionKicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: '#64748B',
    marginTop: 8,
    marginBottom: 6,
  },
  ruleList: { gap: 5, marginBottom: 8 },
  ruleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ruleName: { fontSize: 12, color: '#334155' },
  ruleStatus: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  mutedSmall: { fontSize: 12, color: '#94A3B8' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 11, color: '#64748B', marginTop: 2, marginBottom: 12 },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 8,
    marginBottom: 4,
  },
  th: { flex: 1, fontSize: 11, fontWeight: '700', color: '#64748B' },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  totalRow: { borderBottomWidth: 0, backgroundColor: '#F8FAFC', borderRadius: 6, paddingHorizontal: 4 },
  td: { flex: 1, fontSize: 12, color: '#334155' },
  tdBold: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0F172A' },
});
