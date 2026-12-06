import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { PageHeader } from '../components/PageHeader';
import {
  fetchEquipmentLatest,
  fetchEquipmentRules,
  fetchEquipmentSeries,
  fetchFacilityEquipment,
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import { fetchDashboard } from '../services/dashboardApi';
import {
  EquipmentDto,
  EquipmentRulesDto,
  PumpPoint,
  ReadingDto,
  TankPoint,
} from '../types/admin';
import { DashboardDto, FacilityDto } from '../types/dashboard';

interface TanksPumpsScreenProps {
  auth: AuthContext;
  facility: FacilityDto | null;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

function SeriesMiniChart({
  values,
  color,
  unit,
  maxY,
}: {
  values: { t: string; v: number }[];
  color: string;
  unit: string;
  maxY?: number;
}) {
  if (values.length === 0) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.muted}>No recent series data.</Text>
      </View>
    );
  }
  if (Platform.OS !== 'web') {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.muted}>{values.length} points loaded.</Text>
      </View>
    );
  }
  const w = 480;
  const h = 140;
  const padL = 38;
  const padR = 12;
  const padT = 12;
  const padB = 22;
  const top = maxY ?? Math.max(...values.map((x) => x.v), 1);
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const d = values
    .map((pt, i) => {
      const x = padL + (i / Math.max(1, values.length - 1)) * plotW;
      const y = padT + plotH - (Math.min(pt.v, top) / top) * plotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <View style={{ marginTop: 8 }}>
      {React.createElement(
        'svg',
        { viewBox: `0 0 ${w} ${h}`, style: { width: '100%', height: 140, display: 'block' } },
        [0, 0.5, 1].map((frac, idx) => {
          const y = padT + plotH * (1 - frac);
          return React.createElement(
            'g',
            { key: idx },
            React.createElement('line', {
              x1: padL,
              y1: y,
              x2: w - padR,
              y2: y,
              stroke: '#E2E8F0',
              strokeWidth: 1,
            }),
            React.createElement(
              'text',
              { x: padL - 6, y: y + 3, textAnchor: 'end', fontSize: 10, fill: '#94A3B8' },
              `${Math.round(top * frac)}${unit}`
            )
          );
        }),
        React.createElement('path', {
          d,
          fill: 'none',
          stroke: color,
          strokeWidth: 2,
          strokeLinejoin: 'round',
        })
      )}
    </View>
  );
}

export function TanksPumpsScreen({
  auth,
  facility,
  showMenuButton,
  onOpenMenu,
}: TanksPumpsScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 980;

  const [dashboard, setDashboard] = useState<DashboardDto | null>(null);
  const [equipment, setEquipment] = useState<EquipmentDto[]>([]);
  const [tankPoints, setTankPoints] = useState<TankPoint[]>([]);
  const [pumpPoints, setPumpPoints] = useState<PumpPoint[]>([]);
  const [tankRules, setTankRules] = useState<EquipmentRulesDto | null>(null);
  const [pumpRules, setPumpRules] = useState<EquipmentRulesDto | null>(null);
  const [waterContacts, setWaterContacts] = useState<ReadingDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!facility) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, eqList] = await Promise.all([
        fetchDashboard(facility.id, auth),
        fetchFacilityEquipment(facility.id, auth),
      ]);
      setDashboard(dash);
      setEquipment(eqList);

      const now = new Date();
      const from24h = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
      const from2h = new Date(now.getTime() - 2 * 3600 * 1000).toISOString();
      const toIso = now.toISOString();

      const firstTank = eqList.find((e) => e.type === 'TANK');
      const firstPump = eqList.find((e) => e.type === 'PUMP');

      const [tSeries, pSeries, tRules, pRules] = await Promise.all([
        firstTank
          ? fetchEquipmentSeries(firstTank.id, from24h, toIso, 'HOUR', auth).catch(() => null)
          : Promise.resolve(null),
        firstPump
          ? fetchEquipmentSeries(firstPump.id, from2h, toIso, 'MINUTE', auth).catch(() => null)
          : Promise.resolve(null),
        firstTank ? fetchEquipmentRules(firstTank.id, auth).catch(() => null) : Promise.resolve(null),
        firstPump ? fetchEquipmentRules(firstPump.id, auth).catch(() => null) : Promise.resolve(null),
      ]);

      setTankPoints((tSeries?.points as TankPoint[] | undefined) ?? []);
      setPumpPoints((pSeries?.points as PumpPoint[] | undefined) ?? []);
      setTankRules(tRules);
      setPumpRules(pRules);

      const latestLists = await Promise.all(
        eqList.map((e) => fetchEquipmentLatest(e.id, auth).catch(() => null))
      );
      const contacts = latestLists
        .flatMap((l) => l?.readings ?? [])
        .filter((r) => r.channelType === 'WATER_CONTACT');
      setWaterContacts(contacts);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to load tanks and pumps.'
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
        <Text style={styles.muted}>Select a facility to view tanks & pumps.</Text>
      </View>
    );
  }

  const tankTile = dashboard?.tanks[0] ?? null;
  const tankEq = equipment.find((e) => e.type === 'TANK') ?? null;
  const pumpTile = dashboard?.pumps[0] ?? null;
  const pumpEq = equipment.find((e) => e.type === 'PUMP') ?? null;

  const lowPct = tankRules?.rules.find((r) => r.rule === 'LOW_TANK')?.params.levelPct ?? 30;
  const critPct = tankRules?.rules.find((r) => r.rule === 'CRITICAL_TANK')?.params.levelPct ?? 15;
  const longRunMin = pumpRules?.rules.find((r) => r.rule === 'PUMP_LONG_RUN')?.params.minutes ?? 45;
  const maxStarts = pumpRules?.rules.find((r) => r.rule === 'PUMP_SHORT_CYCLING')?.params.maxStarts ?? 6;
  const windowMin = pumpRules?.rules.find((r) => r.rule === 'PUMP_SHORT_CYCLING')?.params.windowMinutes ?? 60;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Tanks & Pumps"
        subtitle={`${tankEq?.code ?? 'TANK'} · ${pumpEq?.code ?? 'PUMP'} · water-contact sensors`}
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable style={styles.refreshBtn} onPress={load}>
            <Text style={styles.refreshBtnText}>↻ Refresh</Text>
          </Pressable>
        }
      />

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading && !dashboard ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0E7490" />
        </View>
      ) : null}

      {/* Row 1: Tank Detail + Tank 24h Chart */}
      <View style={[styles.row, !isWide && styles.stack]}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>
                {tankTile ? `${tankTile.equipment.code} · ${tankTile.equipment.name}` : 'Main Tank'}
              </Text>
              <Text style={styles.cardSub}>
                {tankEq?.model ?? 'Ultrasonic tank sensor'}
              </Text>
            </View>
            {tankTile?.state ? (
              <View
                style={[
                  styles.pill,
                  {
                    backgroundColor:
                      tankTile.state === 'CRITICAL'
                        ? '#FEE2E2'
                        : tankTile.state === 'LOW'
                        ? '#FEF3C7'
                        : '#DCFCE7',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    {
                      color:
                        tankTile.state === 'CRITICAL'
                          ? '#B91C1C'
                          : tankTile.state === 'LOW'
                          ? '#B45309'
                          : '#15803D',
                    },
                  ]}
                >
                  {tankTile.state}
                </Text>
              </View>
            ) : null}
          </View>

          {tankTile ? (
            <View style={styles.tankRow}>
              <View style={styles.tankGauge}>
                <View
                  style={[
                    styles.tankFill,
                    { height: `${Math.min(100, Math.max(4, tankTile.levelPct ?? 0))}%` },
                  ]}
                />
              </View>
              <View style={styles.kvList}>
                <Text style={styles.bigPct}>
                  {tankTile.levelPct !== null ? `${Math.round(tankTile.levelPct)}%` : '—'}{' '}
                  <Text style={styles.bigSub}>
                    {tankTile.volumeLiters !== null && tankTile.capacityLiters !== null
                      ? `${Math.round(tankTile.volumeLiters)} of ${Math.round(
                          tankTile.capacityLiters
                        )} L`
                      : ''}
                  </Text>
                </Text>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Thresholds</Text>
                  <Text style={styles.kvVal}>
                    Low ≤ {lowPct}% · Critical ≤ {critPct}%
                  </Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Tank height / offset</Text>
                  <Text style={styles.kvVal}>
                    {tankEq?.tank
                      ? `${tankEq.tank.heightCm} cm / ${tankEq.tank.sensorOffsetCm} cm`
                      : '—'}
                  </Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Last reading</Text>
                  <Text style={styles.kvVal}>
                    {tankTile.lastReadingAt
                      ? new Date(tankTile.lastReadingAt).toLocaleTimeString()
                      : '—'}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <Text style={styles.muted}>No tank equipment configured.</Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tank level · last 24 hours</Text>
          <Text style={styles.cardSub}>
            % full · low ({lowPct}%) and critical ({critPct}%) thresholds
          </Text>
          <SeriesMiniChart
            values={tankPoints.map((p) => ({ t: p.t, v: p.levelPct }))}
            color="#0284C7"
            unit="%"
            maxY={100}
          />
        </View>
      </View>

      {/* Row 2: Pump Card + Pump Run Log (Placeholder) & Water-Contact Sensors */}
      <View style={[styles.row, !isWide && styles.stack]}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>
                {pumpTile ? `${pumpTile.equipment.code} · ${pumpTile.equipment.name}` : 'Supply Pump'}
              </Text>
              <Text style={styles.cardSub}>
                {pumpEq?.pump
                  ? `Running at ≥ ${pumpEq.pump.runningAmps} A`
                  : 'Current sensor'}
              </Text>
            </View>
            {pumpTile ? (
              <View
                style={[
                  styles.pill,
                  {
                    backgroundColor:
                      pumpTile.status === 'RUNNING' ? '#DCFCE7' : '#F1F5F9',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    {
                      color:
                        pumpTile.status === 'RUNNING' ? '#15803D' : '#475569',
                    },
                  ]}
                >
                  {pumpTile.status}
                </Text>
              </View>
            ) : null}
          </View>

          {pumpTile ? (
            <>
              <View style={styles.pumpStats}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Current draw</Text>
                  <Text style={styles.statVal}>
                    {pumpTile.amps !== null ? `${pumpTile.amps.toFixed(2)} A` : '—'}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Run time today</Text>
                  <Text style={styles.statVal}>
                    {Math.round(pumpTile.runSecondsToday / 60)} min
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Long run rule</Text>
                  <Text style={styles.statVal}>{longRunMin} min</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Short cycling</Text>
                  <Text style={styles.statVal}>
                    {maxStarts} / {windowMin}m
                  </Text>
                </View>
              </View>

              <Text style={styles.kicker}>CURRENT DRAW · LAST 2 HOURS</Text>
              <SeriesMiniChart
                values={pumpPoints.map((p) => ({ t: p.t, v: p.avgAmps }))}
                color="#0E7490"
                unit="A"
              />
            </>
          ) : (
            <Text style={styles.muted}>No pump equipment configured.</Text>
          )}
        </View>

        <View style={[styles.stack, { flex: 1, gap: 14 }]}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Pump run log</Text>
            <Text style={styles.cardSub}>
              Each run recorded for history and reports
            </Text>
            <View style={styles.placeholderBox}>
              <Text style={styles.placeholderBadge}>PLACEHOLDER</Text>
              <Text style={styles.placeholderText}>
                Individual pump run history (`GET /api/equipment/{'{id}'}/pump-runs`)
                is not yet exposed by the backend API.
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Water-contact sensors</Text>
            <Text style={styles.cardSub}>
              Raise a HIGH alert when wet for consecutive readings
            </Text>
            {waterContacts.length === 0 ? (
              <Text style={styles.muted}>No water-contact readings on equipment.</Text>
            ) : (
              <View style={{ gap: 8, marginTop: 6 }}>
                {waterContacts.map((w) => (
                  <View key={w.channelId} style={styles.contactRow}>
                    <Text style={styles.contactName}>
                      {w.channelKey} · {w.deviceCode}
                    </Text>
                    <View
                      style={[
                        styles.pill,
                        { backgroundColor: w.value > 0 ? '#FEE2E2' : '#DCFCE7' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: w.value > 0 ? '#B91C1C' : '#15803D' },
                        ]}
                      >
                        {w.value > 0 ? 'WET' : 'DRY'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F7FA' },
  content: { padding: 24, gap: 16 },
  emptyRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  refreshBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 13 },
  loadingWrap: { paddingVertical: 40, alignItems: 'center' },
  row: { flexDirection: 'row', gap: 14 },
  stack: { flexDirection: 'column' },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pillText: { fontSize: 10, fontWeight: '700' },
  tankRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  tankGauge: {
    width: 72,
    height: 110,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  tankFill: { width: '100%', backgroundColor: '#0284C7' },
  kvList: { flex: 1, gap: 6 },
  bigPct: { fontSize: 26, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  bigSub: { fontSize: 13, fontWeight: '500', color: '#64748B' },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between' },
  kvLabel: { fontSize: 12, color: '#64748B' },
  kvVal: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  pumpStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  statBox: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statLabel: { fontSize: 10, color: '#64748B' },
  statVal: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  kicker: { fontSize: 10, fontWeight: '700', letterSpacing: 0.7, color: '#64748B' },
  emptyChart: {
    height: 120,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  muted: { fontSize: 12, color: '#64748B' },
  placeholderBox: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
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
  placeholderText: { fontSize: 12, color: '#64748B', lineHeight: 17 },
  contactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  contactName: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
});
