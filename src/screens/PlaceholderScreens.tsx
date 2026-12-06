import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PageHeader } from '../components/PageHeader';
import { fetchDevices } from '../services/aquawiseApi';
import { AuthContext } from '../services/authApi';
import { ChannelDto } from '../types/admin';
import { FacilityDto } from '../types/dashboard';

interface CommonScreenProps {
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

function PlaceholderNotice({
  endpoint,
  description,
}: {
  endpoint: string;
  description: string;
}) {
  return (
    <View style={styles.placeholderBox}>
      <Text style={styles.placeholderBadge}>PLACEHOLDER · BACKEND PENDING</Text>
      <Text style={styles.placeholderDesc}>{description}</Text>
      <Text style={styles.placeholderEndpoint}>Planned API: {endpoint}</Text>
    </View>
  );
}

export function WorkOrdersScreen({
  showMenuButton,
  onOpenMenu,
}: CommonScreenProps) {
  const columns = [
    'Reported',
    'Assigned',
    'Inspecting',
    'Repairing',
    'For verification',
    'Completed',
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Work orders"
        subtitle="Grouped by status · updates live as technicians work"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable style={styles.disabledBtn} disabled>
            <Text style={styles.disabledBtnText}>+ New work order (soon)</Text>
          </Pressable>
        }
      />

      <PlaceholderNotice
        endpoint="GET / POST /api/work-orders"
        description="The Work Orders board layout is ready for integration once the Work Orders module is added to the backend."
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.kanbanRow}>
          {columns.map((col) => (
            <View key={col} style={styles.kanbanCol}>
              <View style={styles.kanbanHeader}>
                <Text style={styles.kanbanTitle}>{col}</Text>
                <Text style={styles.kanbanCount}>0</Text>
              </View>
              <View style={styles.kanbanEmpty}>
                <Text style={styles.muted}>No work orders</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

export function MaintenanceHistoryScreen({
  showMenuButton,
  onOpenMenu,
}: CommonScreenProps) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Maintenance history"
        subtitle="Past issues, inspections and repairs by zone or equipment"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
      />

      <View style={styles.kpiRow}>
        {['Work orders', 'Leak-type alerts', 'Average time to close', 'Returned for rework'].map(
          (label) => (
            <View key={label} style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{label}</Text>
              <Text style={styles.kpiVal}>—</Text>
            </View>
          )
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>History log</Text>
        <PlaceholderNotice
          endpoint="GET /api/maintenance-history"
          description="Closed and verified work orders, inspections, and dismissed alerts will appear here once the maintenance history endpoint is implemented."
        />
      </View>
    </ScrollView>
  );
}

export function ReportsScreen({
  facility,
  showMenuButton,
  onOpenMenu,
}: CommonScreenProps & { facility: FacilityDto | null }) {
  const reportTypes = [
    'Water consumption (Per zone and per day totals)',
    'Suspected leaks (Leak-type alerts, zones, liters lost)',
    'Tank level (Levels, low and critical events)',
    'Sensor accuracy (Calibration and test results)',
    'Estimated cost (Cost per zone with rates used)',
    'Maintenance (Work orders, repairs, verification)',
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Reports"
        subtitle="Generate a report for a period and download it as PDF or CSV"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
      />

      <View style={styles.twoCol}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Generate a report</Text>
          <Text style={styles.cardSub}>
            Facility: {facility?.name ?? 'None selected'}
          </Text>
          <View style={{ gap: 8, marginTop: 10 }}>
            {reportTypes.map((r) => (
              <View key={r} style={styles.listTile}>
                <Text style={styles.listTileText}>{r}</Text>
              </View>
            ))}
          </View>
          <Pressable style={[styles.disabledBtn, { marginTop: 12 }]} disabled>
            <Text style={styles.disabledBtnText}>Generate report (soon)</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent reports</Text>
          <PlaceholderNotice
            endpoint="POST /api/reports/generate · GET /api/reports"
            description="Generated PDF and CSV report exports will be listed here once the reporting service is implemented."
          />
        </View>
      </View>
    </ScrollView>
  );
}

export function AiSummaryScreen({
  facility,
  showMenuButton,
  onOpenMenu,
}: CommonScreenProps & { facility: FacilityDto | null }) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="AI-assisted summary"
        subtitle="Plain-language summary of recorded data · for people to check, not to act on alone"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
      />

      <View style={styles.twoCol}>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.cardTitle}>Request a summary</Text>
          <Text style={styles.cardSub}>
            Facility: {facility?.name ?? 'None selected'}
          </Text>
          <Pressable style={[styles.disabledBtn, { marginTop: 12 }]} disabled>
            <Text style={styles.disabledBtnText}>Generate summary (soon)</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { flex: 1.6 }]}>
          <Text style={styles.cardTitle}>Water operations summary</Text>
          <PlaceholderNotice
            endpoint="POST /api/ai-summaries"
            description="AI-generated operations overviews, suspected leak zones, consumption trends, and maintenance recommendations will appear here once the AI Summary backend endpoint is implemented."
          />
        </View>
      </View>
    </ScrollView>
  );
}

export function SensorAccuracyScreen({
  auth,
  facility,
  showMenuButton,
  onOpenMenu,
}: CommonScreenProps & { auth: AuthContext; facility: FacilityDto | null }) {
  const [flowChannels, setFlowChannels] = useState<
    { deviceCode: string; channel: ChannelDto }[]
  >([]);

  useEffect(() => {
    if (!facility) return;
    fetchDevices(facility.id, auth)
      .then((devs) => {
        const list = devs.flatMap((d) =>
          d.channels
            .filter((c) => c.type === 'FLOW')
            .map((channel) => ({ deviceCode: d.deviceCode, channel }))
        );
        setFlowChannels(list);
      })
      .catch(() => {});
  }, [auth, facility]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Calibration & accuracy"
        subtitle="Flow sensors are calibrated with measured volumes · pass mark ±5%"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
      />

      <View style={styles.kpiRow}>
        {flowChannels.length === 0 ? (
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Flow channels</Text>
            <Text style={styles.kpiVal}>—</Text>
          </View>
        ) : (
          flowChannels.map(({ deviceCode, channel }) => (
            <View key={channel.id} style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>
                {deviceCode} · {channel.channelKey}
              </Text>
              <Text style={styles.kpiVal}>
                K {channel.activeKFactor ?? 450}{' '}
                <Text style={styles.kpiUnit}>pulses/L</Text>
              </Text>
              <Text style={styles.muted}>{channel.model ?? 'YF-S201'}</Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.twoCol}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Calibration trials</Text>
          <PlaceholderNotice
            endpoint="POST /api/channels/{id}/calibration-trials"
            description="Interactive calibration trial recording and K-factor updates will be enabled once the calibration endpoint is implemented."
          />
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Accuracy tests & K-factor history</Text>
          <PlaceholderNotice
            endpoint="GET /api/channels/{id}/calibrations"
            description="Historical K-factor revisions and ±5% accuracy test logs will appear here."
          />
        </View>
      </View>
    </ScrollView>
  );
}

export function SettingsAuditScreen({
  showMenuButton,
  onOpenMenu,
}: CommonScreenProps) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Settings & Audit Log"
        subtitle="Global system parameters and configuration change history"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
      />

      <View style={styles.twoCol}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>System settings</Text>
          <PlaceholderNotice
            endpoint="GET / PUT /api/settings"
            description="Global settings (telemetry interval, stale timeout, heartbeat sweep) are currently stored in the database and will be editable here once exposed via HTTP."
          />
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Audit log</Text>
          <PlaceholderNotice
            endpoint="GET /api/audit-log"
            description="Automatic audit trail entries from `audit_log` will be searchable here once the audit log endpoint is added."
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F7FA' },
  content: { padding: 24, gap: 16 },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B' },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 4,
  },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  kpiVal: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  kpiUnit: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  muted: { fontSize: 12, color: '#64748B' },
  disabledBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#F8FAFC',
  },
  disabledBtnText: { fontSize: 12, color: '#94A3B8', fontWeight: '600' },
  placeholderBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 14,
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
  placeholderDesc: { fontSize: 12, color: '#475569', lineHeight: 18 },
  placeholderEndpoint: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  kanbanRow: { flexDirection: 'row', gap: 12 },
  kanbanCol: {
    width: 210,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
  },
  kanbanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kanbanTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  kanbanCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  kanbanEmpty: {
    height: 120,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTile: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 10,
  },
  listTileText: { fontSize: 12, color: '#334155', fontWeight: '500' },
});
