import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PageHeader } from '../components/PageHeader';
import {
  acknowledgeAlert,
  dismissAlert,
  fetchAlertDetail,
  fetchAlerts,
  resolveAlert,
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import { AlertDetail } from '../types/admin';
import {
  AlertSeverity,
  AlertStatus,
  AlertSummary,
  FacilityDto,
} from '../types/dashboard';

interface AlertsScreenProps {
  auth: AuthContext;
  facility: FacilityDto | null;
  onOpenAlertCountChange: (count: number) => void;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

const STATUS_TABS: { label: string; status?: AlertStatus }[] = [
  { label: 'All' },
  { label: 'Open', status: 'OPEN' },
  { label: 'Acknowledged', status: 'ACKNOWLEDGED' },
  { label: 'In maintenance', status: 'IN_MAINTENANCE' },
  { label: 'Resolved', status: 'RESOLVED' },
  { label: 'Dismissed', status: 'DISMISSED' },
];

const SEVERITIES: { label: string; value: AlertSeverity | '' }[] = [
  { label: 'All severities', value: '' },
  { label: 'High', value: 'HIGH' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'Low', value: 'LOW' },
];

export function AlertsScreen({
  auth,
  facility,
  onOpenAlertCountChange,
  showMenuButton,
  onOpenMenu,
}: AlertsScreenProps) {
  const [alerts, setAlerts] = useState<AlertSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<AlertStatus | undefined>(undefined);
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | ''>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [detail, setDetail] = useState<AlertDetail | null>(null);
  const [dismissTarget, setDismissTarget] = useState<AlertSummary | null>(null);
  const [dismissReason, setDismissReason] = useState('');

  const load = useCallback(async () => {
    if (!facility) return;
    setLoading(true);
    setError(null);
    try {
      const [paged, openPaged] = await Promise.all([
        fetchAlerts(
          {
            facilityId: facility.id,
            statuses: statusFilter ? [statusFilter] : undefined,
            severity: severityFilter,
            q: search,
            pageSize: 30,
          },
          auth
        ),
        fetchAlerts(
          {
            facilityId: facility.id,
            statuses: ['OPEN', 'ACKNOWLEDGED', 'IN_MAINTENANCE'],
            pageSize: 1,
          },
          auth
        ),
      ]);
      setAlerts(paged.items);
      setTotal(paged.total);
      onOpenAlertCountChange(openPaged.total);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to load alerts.'
      );
    } finally {
      setLoading(false);
    }
  }, [auth, facility, onOpenAlertCountChange, search, severityFilter, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAcknowledge = async (a: AlertSummary) => {
    setBusyId(a.id);
    setError(null);
    try {
      await acknowledgeAlert(a.id, auth);
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Acknowledge failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolve = async (a: AlertSummary) => {
    setBusyId(a.id);
    setError(null);
    try {
      await resolveAlert(a.id, 'Resolved from WebAdmin', auth);
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Resolve failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDismiss = async () => {
    if (!dismissTarget || !dismissReason.trim()) return;
    setBusyId(dismissTarget.id);
    setError(null);
    try {
      await dismissAlert(dismissTarget.id, dismissReason.trim(), auth);
      setDismissTarget(null);
      setDismissReason('');
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Dismiss failed.');
    } finally {
      setBusyId(null);
    }
  };

  const openDetail = async (id: string) => {
    try {
      const d = await fetchAlertDetail(id, auth);
      setDetail(d);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Failed to load detail.');
    }
  };

  if (!facility) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.muted}>Select a facility to view alerts.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Alerts"
        subtitle="Every rule hit becomes one alert · repeats raise its count"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable style={styles.refreshBtn} onPress={load}>
            <Text style={styles.refreshBtnText}>↻ Refresh</Text>
          </Pressable>
        }
      />

      {/* Filter Bar */}
      <View style={styles.filterCard}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search alert no., zone or title"
          placeholderTextColor="#94A3B8"
        />

        <View style={styles.chipRow}>
          {STATUS_TABS.map((t) => {
            const active = statusFilter === t.status;
            return (
              <Pressable
                key={t.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(t.status)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.chipRow}>
          {SEVERITIES.map((s) => {
            const active = severityFilter === s.value;
            return (
              <Pressable
                key={s.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSeverityFilter(s.value)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {s.label}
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

      {loading && alerts.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0E7490" />
        </View>
      ) : null}

      {/* Alerts List */}
      <View style={styles.card}>
        {alerts.length === 0 ? (
          <Text style={styles.muted}>No alerts match the current filters.</Text>
        ) : (
          alerts.map((a) => {
            const isBusy = busyId === a.id;
            const canAct = a.status === 'OPEN' || a.status === 'ACKNOWLEDGED';
            return (
              <View key={a.id} style={styles.alertRow}>
                <Pressable style={styles.alertMain} onPress={() => openDetail(a.id)}>
                  <View style={styles.alertMetaTop}>
                    <Text style={styles.alertNo}>{a.alertNo}</Text>
                    <View
                      style={[
                        styles.pill,
                        {
                          backgroundColor:
                            a.severity === 'HIGH'
                              ? '#FEE2E2'
                              : a.severity === 'MEDIUM'
                              ? '#FEF3C7'
                              : '#E0F2FE',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          {
                            color:
                              a.severity === 'HIGH'
                                ? '#B91C1C'
                                : a.severity === 'MEDIUM'
                                ? '#B45309'
                                : '#0369A1',
                          },
                        ]}
                      >
                        {a.severity}
                      </Text>
                    </View>
                    <View style={[styles.pill, { backgroundColor: '#F1F5F9' }]}>
                      <Text style={[styles.pillText, { color: '#334155' }]}>
                        {a.status}
                      </Text>
                    </View>
                    <Text style={styles.countText}>×{a.occurrenceCount}</Text>
                  </View>
                  <Text style={styles.alertTitle}>{a.title}</Text>
                  <Text style={styles.alertSub}>
                    {[a.zone?.name, a.equipment?.name, a.device?.deviceCode]
                      .filter(Boolean)
                      .join(' · ') || facility.name}{' '}
                    · Started {new Date(a.startedAt).toLocaleString()}
                  </Text>
                </Pressable>

                <View style={styles.actionsCol}>
                  {a.status === 'OPEN' ? (
                    <Pressable
                      style={styles.actionBtn}
                      onPress={() => handleAcknowledge(a)}
                      disabled={isBusy}
                    >
                      <Text style={styles.actionBtnText}>Acknowledge</Text>
                    </Pressable>
                  ) : null}
                  {canAct ? (
                    <>
                      <Pressable
                        style={styles.actionBtn}
                        onPress={() => handleResolve(a)}
                        disabled={isBusy}
                      >
                        <Text style={styles.actionBtnText}>Resolve</Text>
                      </Pressable>
                      <Pressable
                        style={styles.actionBtn}
                        onPress={() => {
                          setDismissTarget(a);
                          setDismissReason('');
                        }}
                        disabled={isBusy}
                      >
                        <Text style={styles.actionBtnText}>Dismiss</Text>
                      </Pressable>
                    </>
                  ) : null}
                  <Pressable
                    style={styles.woPlaceholderBtn}
                    disabled
                  >
                    <Text style={styles.woPlaceholderText}>Create WO (soon)</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}

        <Text style={styles.footerCount}>
          Showing {alerts.length} of {total} alerts · newest first
        </Text>
      </View>

      {/* Lifecycle Legend */}
      <View style={styles.card}>
        <Text style={styles.legendTitle}>How alert status moves</Text>
        <Text style={styles.legendSub}>
          OPEN (Rule fires) → ACKNOWLEDGED (Manager or supervisor) → IN MAINTENANCE (Work order created) → RESOLVED (Work order verified & closed)
        </Text>
      </View>

      {/* Dismiss Modal */}
      <Modal visible={Boolean(dismissTarget)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Dismiss alert</Text>
            <Text style={styles.modalSub}>
              {dismissTarget?.alertNo} · A reason is required to dismiss as a false alarm.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={dismissReason}
              onChangeText={setDismissReason}
              placeholder="e.g. Night cleaning crew"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.actionBtn}
                onPress={() => setDismissTarget(null)}
              >
                <Text style={styles.actionBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={handleConfirmDismiss}
                disabled={!dismissReason.trim()}
              >
                <Text style={styles.primaryBtnText}>Confirm dismiss</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal visible={Boolean(detail)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {detail?.alert.alertNo} · {detail?.alert.title}
            </Text>
            <Text style={styles.modalSub}>
              Type: {detail?.alert.type} · Duration:{' '}
              {Math.round((detail?.durationSeconds ?? 0) / 60)} min
              {detail?.estimatedCostPhp !== null && detail?.estimatedCostPhp !== undefined
                ? ` · Est. cost ₱${detail.estimatedCostPhp.toFixed(2)}`
                : ''}
            </Text>
            {detail?.closeReason ? (
              <Text style={styles.modalSub}>Close note: {detail.closeReason}</Text>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable style={styles.primaryBtn} onPress={() => setDetail(null)}>
                <Text style={styles.primaryBtnText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F7FA' },
  content: { padding: 24, gap: 14 },
  emptyRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  muted: { fontSize: 12, color: '#64748B' },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  refreshBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  filterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  searchInput: {
    height: 38,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  chipActive: { backgroundColor: '#0E7490' },
  chipText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 13 },
  loadingWrap: { paddingVertical: 40, alignItems: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  alertRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  alertMain: { flex: 1, minWidth: 240 },
  alertMetaTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  alertNo: { fontSize: 11, fontWeight: '700', color: '#475569' },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontSize: 10, fontWeight: '700' },
  countText: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  alertTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  alertSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  actionsCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actionBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  actionBtnText: { fontSize: 11, fontWeight: '600', color: '#0F172A' },
  woPlaceholderBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#F8FAFC',
  },
  woPlaceholderText: { fontSize: 11, color: '#94A3B8' },
  footerCount: { fontSize: 11, color: '#64748B', marginTop: 12 },
  legendTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  legendSub: { fontSize: 12, color: '#475569', lineHeight: 18 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  modalSub: { fontSize: 12, color: '#64748B', lineHeight: 18 },
  modalInput: {
    height: 40,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  primaryBtn: {
    backgroundColor: '#0E7490',
    borderRadius: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
});
