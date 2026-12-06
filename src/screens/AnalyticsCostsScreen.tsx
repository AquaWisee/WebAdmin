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
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import { fetchDashboard } from '../services/dashboardApi';
import { ConsumptionPeriod, ZoneConsumption, ZoneDto } from '../types/admin';
import { DashboardDto, FacilityDto } from '../types/dashboard';

interface AnalyticsCostsScreenProps {
  auth: AuthContext;
  facility: FacilityDto | null;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

const PERIODS: { id: ConsumptionPeriod; label: string }[] = [
  { id: 'TODAY', label: 'Today' },
  { id: 'WEEK', label: 'This week' },
  { id: 'MONTH', label: 'This month' },
];

export function AnalyticsCostsScreen({
  auth,
  facility,
  showMenuButton,
  onOpenMenu,
}: AnalyticsCostsScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [period, setPeriod] = useState<ConsumptionPeriod>('MONTH');
  const [dashboard, setDashboard] = useState<DashboardDto | null>(null);
  const [rows, setRows] = useState<{ zone: ZoneDto; data: ZoneConsumption }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!facility) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, zones] = await Promise.all([
        fetchDashboard(facility.id, auth),
        fetchFacilityZones(facility.id, auth),
      ]);
      setDashboard(dash);
      const consumptions = await Promise.all(
        zones.map(async (zone) => ({
          zone,
          data: await fetchZoneConsumption(zone.id, period, auth),
        }))
      );
      setRows(consumptions);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to load analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, [auth, facility, period]);

  useEffect(() => {
    load();
  }, [load]);

  if (!facility) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.muted}>Select a facility to view analytics.</Text>
      </View>
    );
  }

  const totalLiters = rows.reduce((s, r) => s + r.data.liters, 0);
  const totalM3 = totalLiters / 1000;
  const totalCost = rows.reduce((s, r) => s + (r.data.estimatedCostPhp ?? 0), 0);
  const largest = [...rows].sort((a, b) => b.data.liters - a.data.liters)[0];
  const largestShare =
    largest && totalLiters > 0
      ? Math.round((largest.data.liters / totalLiters) * 100)
      : 0;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Analytics & costs"
        subtitle={`Consumption trends and estimated water cost · ${facility.name}`}
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable style={styles.refreshBtn} onPress={load}>
            <Text style={styles.refreshBtnText}>↻ Refresh</Text>
          </Pressable>
        }
      />

      <View style={styles.tabGroup}>
        {PERIODS.map((p) => {
          const active = p.id === period;
          return (
            <Pressable
              key={p.id}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setPeriod(p.id)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading && rows.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0E7490" />
        </View>
      ) : null}

      <View style={[styles.kpiRow, !isWide && styles.stack]}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Total consumption</Text>
          <Text style={styles.kpiVal}>
            {Math.round(totalLiters).toLocaleString()} L
          </Text>
          <Text style={styles.kpiSub}>{totalM3.toFixed(2)} m³</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Estimated cost</Text>
          <Text style={styles.kpiVal}>₱{totalCost.toFixed(2)}</Text>
          <Text style={styles.kpiSub}>
            {dashboard?.totals.ratePerM3 !== null &&
            dashboard?.totals.ratePerM3 !== undefined
              ? `At ₱${dashboard.totals.ratePerM3.toFixed(2)} / m³`
              : 'No active rate'}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Largest share</Text>
          <Text style={styles.kpiVal}>{largest ? largest.zone.name : '—'}</Text>
          <Text style={styles.kpiSub}>{largestShare}% of total use</Text>
        </View>
      </View>

      <View style={[styles.row, !isWide && styles.stack]}>
        <View style={[styles.card, { flex: 1.5 }]}>
          <Text style={styles.cardTitle}>Estimated cost by zone</Text>
          <Text style={styles.cardSub}>
            (liters ÷ 1,000) × active water rate
          </Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { flex: 1.5 }]}>Zone</Text>
            <Text style={styles.th}>Liters</Text>
            <Text style={styles.th}>m³</Text>
            <Text style={styles.th}>Est. cost</Text>
          </View>
          {rows.map(({ zone, data }) => (
            <View key={zone.id} style={styles.tableRow}>
              <Text style={[styles.tdBold, { flex: 1.5 }]}>{zone.name}</Text>
              <Text style={styles.td}>
                {Math.round(data.liters).toLocaleString()} L
              </Text>
              <Text style={styles.td}>{data.cubicMeters.toFixed(2)}</Text>
              <Text style={styles.td}>
                {data.estimatedCostPhp !== null
                  ? `₱${data.estimatedCostPhp.toFixed(2)}`
                  : '—'}
              </Text>
            </View>
          ))}
        </View>

        <View style={[styles.card, { flex: 1 }]}>
          <View style={styles.rateHeader}>
            <Text style={styles.cardTitle}>Water rate</Text>
            <View style={styles.placeholderPill}>
              <Text style={styles.placeholderPillText}>Update rate (soon)</Text>
            </View>
          </View>
          <Text style={styles.rateVal}>
            {dashboard?.totals.ratePerM3 !== null &&
            dashboard?.totals.ratePerM3 !== undefined
              ? `₱${dashboard.totals.ratePerM3.toFixed(2)}`
              : '—'}{' '}
            <Text style={styles.rateUnit}>per m³</Text>
          </Text>
          <Text style={styles.muted}>
            Water rate management endpoint (`POST /api/facilities/{'{id}'}/rates`)
            will appear here once implemented on the backend.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F7FA' },
  content: { padding: 24, gap: 16 },
  emptyRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  muted: { fontSize: 12, color: '#64748B', lineHeight: 18 },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  refreshBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  tabGroup: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 9,
    padding: 3,
    gap: 2,
  },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 7 },
  tabBtnActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  tabTextActive: { color: '#0F172A' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 13 },
  loadingWrap: { paddingVertical: 32, alignItems: 'center' },
  kpiRow: { flexDirection: 'row', gap: 14 },
  row: { flexDirection: 'row', gap: 14 },
  stack: { flexDirection: 'column' },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  kpiVal: { fontSize: 24, fontWeight: '700', color: '#0F172A', marginTop: 6 },
  kpiSub: { fontSize: 11, color: '#64748B', marginTop: 4 },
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
  },
  th: { flex: 1, fontSize: 11, fontWeight: '700', color: '#64748B' },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  td: { flex: 1, fontSize: 12, color: '#334155' },
  tdBold: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0F172A' },
  rateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  placeholderPill: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  placeholderPillText: { fontSize: 11, color: '#94A3B8' },
  rateVal: { fontSize: 26, fontWeight: '700', color: '#0F172A', marginBottom: 8 },
  rateUnit: { fontSize: 13, fontWeight: '500', color: '#64748B' },
});
