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
  createChannel,
  createDevice,
  fetchDevices,
  fetchFacilityEquipment,
  fetchFacilityZones,
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import { ChannelType, DeviceDto, EquipmentDto, ZoneDto } from '../types/admin';
import { FacilityDto } from '../types/dashboard';

interface DevicesScreenProps {
  auth: AuthContext;
  facility: FacilityDto | null;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

const CHANNEL_TYPES: ChannelType[] = [
  'FLOW',
  'TANK_LEVEL',
  'PUMP_CURRENT',
  'WATER_CONTACT',
];

export function DevicesScreen({
  auth,
  facility,
  showMenuButton,
  onOpenMenu,
}: DevicesScreenProps) {
  const [devices, setDevices] = useState<DeviceDto[]>([]);
  const [zones, setZones] = useState<ZoneDto[]>([]);
  const [equipment, setEquipment] = useState<EquipmentDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);

  const [channelTarget, setChannelTarget] = useState<DeviceDto | null>(null);
  const [chKey, setChKey] = useState('');
  const [chType, setChType] = useState<ChannelType>('FLOW');
  const [chModel, setChModel] = useState('');
  const [chZoneId, setChZoneId] = useState<string>('');
  const [chEquipId, setChEquipId] = useState<string>('');

  const load = useCallback(async () => {
    if (!facility) return;
    setLoading(true);
    setError(null);
    try {
      const [devs, zList, eqList] = await Promise.all([
        fetchDevices(facility.id, auth),
        fetchFacilityZones(facility.id, auth),
        fetchFacilityEquipment(facility.id, auth),
      ]);
      setDevices(devs);
      setZones(zList);
      setEquipment(eqList);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to load devices.'
      );
    } finally {
      setLoading(false);
    }
  }, [auth, facility]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRegister = async () => {
    if (!facility || !newCode.trim() || !newName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await createDevice(
        {
          facilityId: facility.id,
          deviceCode: newCode.trim().toUpperCase(),
          name: newName.trim(),
        },
        auth
      );
      setRegisterOpen(false);
      setNewCode('');
      setNewName('');
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to register node.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddChannel = async () => {
    if (!channelTarget || !chKey.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await createChannel(
        channelTarget.id,
        {
          channelKey: chKey.trim().toUpperCase(),
          type: chType,
          model: chModel.trim() || null,
          zoneId: chZoneId || null,
          equipmentId: chEquipId || null,
          locationDescription: null,
        },
        auth
      );
      setChannelTarget(null);
      setChKey('');
      setChModel('');
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to add channel.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!facility) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.muted}>Select a facility to manage devices.</Text>
      </View>
    );
  }

  const onlineCount = devices.filter((d) => d.status === 'ONLINE').length;
  const totalChannels = devices.reduce((s, d) => s + d.channels.length, 0);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Devices"
        subtitle="Monitoring nodes, sensor channels and MQTT credentials"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable
            style={styles.primaryBtn}
            onPress={() => setRegisterOpen(true)}
          >
            <Text style={styles.primaryBtnText}>+ Register node</Text>
          </Pressable>
        }
      />

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Nodes online</Text>
          <Text style={styles.kpiVal}>
            {onlineCount} / {devices.length}
          </Text>
          <Text style={styles.kpiSub}>Offline after 2 missed heartbeats</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Sensor channels</Text>
          <Text style={styles.kpiVal}>{totalChannels}</Text>
          <Text style={styles.kpiSub}>Mapped to zones and equipment</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Readings today</Text>
          <Text style={styles.kpiVal}>—</Text>
          <Text style={styles.kpiSub}>Placeholder (metrics endpoint pending)</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Rejected today</Text>
          <Text style={styles.kpiVal}>—</Text>
          <Text style={styles.kpiSub}>Placeholder (`ingest_rejections` API)</Text>
        </View>
      </View>

      {loading && devices.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0E7490" />
        </View>
      ) : null}

      {devices.map((d) => (
        <View key={d.id} style={styles.card}>
          <View style={styles.nodeHeader}>
            <View style={{ flex: 1 }}>
              <View style={styles.nodeTitleRow}>
                <Text style={styles.nodeCode}>{d.deviceCode}</Text>
                <View
                  style={[
                    styles.pill,
                    {
                      backgroundColor:
                        d.status === 'ONLINE'
                          ? '#DCFCE7'
                          : d.status === 'STALE'
                          ? '#FEF3C7'
                          : '#FEE2E2',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      {
                        color:
                          d.status === 'ONLINE'
                            ? '#15803D'
                            : d.status === 'STALE'
                            ? '#B45309'
                            : '#B91C1C',
                      },
                    ]}
                  >
                    {d.status}
                  </Text>
                </View>
              </View>
              <Text style={styles.nodeSub}>
                {d.name} · Firmware {d.firmwareVersion ?? '—'} · IP{' '}
                {d.ipAddress ?? '—'} · RSSI {d.rssi !== null ? `${d.rssi} dBm` : '—'}
              </Text>
            </View>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                setChannelTarget(d);
                setChZoneId(zones[0]?.id ?? '');
                setChEquipId('');
              }}
            >
              <Text style={styles.secondaryBtnText}>+ Add channel</Text>
            </Pressable>
          </View>

          <View style={styles.channelList}>
            {d.channels.length === 0 ? (
              <Text style={styles.muted}>No channels mapped yet.</Text>
            ) : (
              d.channels.map((c) => (
                <View key={c.id} style={styles.channelRow}>
                  <Text style={styles.chKey}>{c.channelKey}</Text>
                  <Text style={styles.chType}>{c.type}</Text>
                  <Text style={styles.chModel}>{c.model ?? '—'}</Text>
                  <Text style={styles.chModel}>
                    {c.activeKFactor ? `K=${c.activeKFactor}` : ''}
                  </Text>
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor:
                          c.health === 'OK' ? '#DCFCE7' : '#FEF3C7',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: c.health === 'OK' ? '#15803D' : '#B45309' },
                      ]}
                    >
                      {c.health}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      ))}

      {/* Register Node Modal */}
      <Modal visible={registerOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Register monitoring node</Text>
            <TextInput
              style={styles.input}
              value={newCode}
              onChangeText={setNewCode}
              placeholder="Device code (e.g. NODE-03)"
              autoCapitalize="characters"
            />
            <TextInput
              style={styles.input}
              value={newName}
              onChangeText={setNewName}
              placeholder="Name (e.g. Utility node)"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setRegisterOpen(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={handleRegister}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>
                  {saving ? 'Saving...' : 'Register'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Channel Modal */}
      <Modal visible={Boolean(channelTarget)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Add channel to {channelTarget?.deviceCode}
            </Text>
            <TextInput
              style={styles.input}
              value={chKey}
              onChangeText={setChKey}
              placeholder="Channel key (e.g. F1, T1, P1, W1)"
              autoCapitalize="characters"
            />
            <View style={styles.chipRow}>
              {CHANNEL_TYPES.map((t) => (
                <Pressable
                  key={t}
                  style={[styles.chip, chType === t && styles.chipActive]}
                  onPress={() => setChType(t)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      chType === t && styles.chipTextActive,
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.input}
              value={chModel}
              onChangeText={setChModel}
              placeholder="Sensor model (optional, e.g. YF-S201)"
            />
            {zones.length > 0 ? (
              <View style={styles.chipRow}>
                {zones.map((z) => (
                  <Pressable
                    key={z.id}
                    style={[
                      styles.chip,
                      chZoneId === z.id && styles.chipActive,
                    ]}
                    onPress={() =>
                      setChZoneId(chZoneId === z.id ? '' : z.id)
                    }
                  >
                    <Text
                      style={[
                        styles.chipText,
                        chZoneId === z.id && styles.chipTextActive,
                      ]}
                    >
                      Zone: {z.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {equipment.length > 0 ? (
              <View style={styles.chipRow}>
                {equipment.map((e) => (
                  <Pressable
                    key={e.id}
                    style={[
                      styles.chip,
                      chEquipId === e.id && styles.chipActive,
                    ]}
                    onPress={() =>
                      setChEquipId(chEquipId === e.id ? '' : e.id)
                    }
                  >
                    <Text
                      style={[
                        styles.chipText,
                        chEquipId === e.id && styles.chipTextActive,
                      ]}
                    >
                      {e.code}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setChannelTarget(null)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={handleAddChannel}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>
                  {saving ? 'Adding...' : 'Add channel'}
                </Text>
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
  primaryBtn: {
    backgroundColor: '#0E7490',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  secondaryBtnText: { color: '#0F172A', fontSize: 12, fontWeight: '600' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 12 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard: {
    flex: 1,
    minWidth: 170,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  kpiVal: { fontSize: 24, fontWeight: '700', color: '#0F172A', marginTop: 6 },
  kpiSub: { fontSize: 11, color: '#64748B', marginTop: 4 },
  loadingWrap: { paddingVertical: 32, alignItems: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  nodeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  nodeTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nodeCode: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  nodeSub: { fontSize: 12, color: '#64748B', marginTop: 3 },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontSize: 10, fontWeight: '700' },
  channelList: { gap: 6 },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chKey: { fontSize: 12, fontWeight: '700', color: '#0F172A', width: 42 },
  chType: { fontSize: 11, fontWeight: '600', color: '#334155', width: 110 },
  chModel: { fontSize: 11, color: '#64748B', flex: 1 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  input: {
    height: 40,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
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
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
});
