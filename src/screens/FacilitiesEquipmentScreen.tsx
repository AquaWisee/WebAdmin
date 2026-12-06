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
  createEquipment,
  createFacility,
  createZone,
  fetchFacilityEquipment,
  fetchFacilityZones,
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import { EquipmentDto, ZoneDto } from '../types/admin';
import { EquipmentType, FacilityDto } from '../types/dashboard';

interface FacilitiesEquipmentScreenProps {
  auth: AuthContext;
  facilities: FacilityDto[];
  selectedFacility: FacilityDto | null;
  onFacilitiesChanged: () => void;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

const EQUIP_TYPES: EquipmentType[] = [
  'PUMP',
  'TANK',
  'PIPE_SECTION',
  'FIXTURE',
  'OTHER',
];

export function FacilitiesEquipmentScreen({
  auth,
  facilities,
  selectedFacility,
  onFacilitiesChanged,
  showMenuButton,
  onOpenMenu,
}: FacilitiesEquipmentScreenProps) {
  const [zones, setZones] = useState<ZoneDto[]>([]);
  const [equipment, setEquipment] = useState<EquipmentDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [facModal, setFacModal] = useState(false);
  const [facCode, setFacCode] = useState('');
  const [facName, setFacName] = useState('');
  const [facTz, setFacTz] = useState('Asia/Manila');

  const [zoneModal, setZoneModal] = useState(false);
  const [zoneCode, setZoneCode] = useState('');
  const [zoneName, setZoneName] = useState('');
  const [zoneLoc, setZoneLoc] = useState('');

  const [eqModal, setEqModal] = useState(false);
  const [eqCode, setEqCode] = useState('');
  const [eqName, setEqName] = useState('');
  const [eqType, setEqType] = useState<EquipmentType>('FIXTURE');

  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!selectedFacility) return;
    setLoading(true);
    setError(null);
    try {
      const [z, e] = await Promise.all([
        fetchFacilityZones(selectedFacility.id, auth),
        fetchFacilityEquipment(selectedFacility.id, auth),
      ]);
      setZones(z);
      setEquipment(e);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to load facilities and equipment.'
      );
    } finally {
      setLoading(false);
    }
  }, [auth, selectedFacility]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateFacility = async () => {
    setSaving(true);
    setError(null);
    try {
      await createFacility(
        {
          code: facCode.trim().toUpperCase(),
          name: facName.trim(),
          type: null,
          address: null,
          timeZone: facTz.trim() || 'Asia/Manila',
        },
        auth
      );
      setFacModal(false);
      setFacCode('');
      setFacName('');
      onFacilitiesChanged();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to create facility.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateZone = async () => {
    if (!selectedFacility) return;
    setSaving(true);
    setError(null);
    try {
      await createZone(
        selectedFacility.id,
        {
          code: zoneCode.trim().toUpperCase(),
          name: zoneName.trim(),
          locationDescription: zoneLoc.trim() || null,
          quietHoursStart: null,
          quietHoursEnd: null,
          dailyLimitLiters: null,
        },
        auth
      );
      setZoneModal(false);
      setZoneCode('');
      setZoneName('');
      setZoneLoc('');
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to create zone.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEquipment = async () => {
    if (!selectedFacility) return;
    setSaving(true);
    setError(null);
    try {
      await createEquipment(
        {
          facilityId: selectedFacility.id,
          zoneId: zones[0]?.id ?? null,
          code: eqCode.trim().toUpperCase(),
          name: eqName.trim(),
          type: eqType,
          brand: null,
          model: null,
          serialNo: null,
          locationDescription: null,
          tank:
            eqType === 'TANK'
              ? { capacityLiters: 200, heightCm: 90, sensorOffsetCm: 25 }
              : null,
          pump: eqType === 'PUMP' ? { runningAmps: 0.3 } : null,
          installedAt: null,
          notes: null,
        },
        auth
      );
      setEqModal(false);
      setEqCode('');
      setEqName('');
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to register equipment.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Facilities & Equipment"
        subtitle="Manage facilities, monitored zones, and QR-tagged equipment"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable style={styles.primaryBtn} onPress={() => setFacModal(true)}>
            <Text style={styles.primaryBtnText}>+ Add facility</Text>
          </Pressable>
        }
      />

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Facilities */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Facilities ({facilities.length})</Text>
        {facilities.map((f) => (
          <View key={f.id} style={styles.rowItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>
                {f.code} · {f.name}
              </Text>
              <Text style={styles.itemSub}>
                {f.timeZone} · {f.address ?? 'No address'}
              </Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{f.status}</Text>
            </View>
          </View>
        ))}
      </View>

      {loading ? <ActivityIndicator size="large" color="#0E7490" /> : null}

      {/* Zones */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>
            Zones in {selectedFacility?.name ?? '—'} ({zones.length})
          </Text>
          {selectedFacility ? (
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => setZoneModal(true)}
            >
              <Text style={styles.secondaryBtnText}>+ Add zone</Text>
            </Pressable>
          ) : null}
        </View>
        {zones.map((z) => (
          <View key={z.id} style={styles.rowItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>
                {z.code} · {z.name}
              </Text>
              <Text style={styles.itemSub}>
                {z.locationDescription ?? 'No location description'} · Daily limit:{' '}
                {z.dailyLimitLiters ? `${z.dailyLimitLiters} L` : 'None'}
              </Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{z.status}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Equipment */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Equipment ({equipment.length})</Text>
          {selectedFacility ? (
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => setEqModal(true)}
            >
              <Text style={styles.secondaryBtnText}>+ Register equipment</Text>
            </Pressable>
          ) : null}
        </View>
        {equipment.map((e) => (
          <View key={e.id} style={styles.rowItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>
                {e.code} · {e.name}
              </Text>
              <Text style={styles.itemSub}>
                {e.type} {e.zone ? `· ${e.zone.name}` : ''} · QR: {e.qrPayload}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Modals */}
      <Modal visible={facModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create facility</Text>
            <TextInput
              style={styles.input}
              value={facCode}
              onChangeText={setFacCode}
              placeholder="Code (e.g. FAC-02)"
            />
            <TextInput
              style={styles.input}
              value={facName}
              onChangeText={setFacName}
              placeholder="Facility name"
            />
            <TextInput
              style={styles.input}
              value={facTz}
              onChangeText={setFacTz}
              placeholder="IANA TimeZone (Asia/Manila)"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setFacModal(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={handleCreateFacility}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={zoneModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create zone</Text>
            <TextInput
              style={styles.input}
              value={zoneCode}
              onChangeText={setZoneCode}
              placeholder="Code (e.g. KIT)"
            />
            <TextInput
              style={styles.input}
              value={zoneName}
              onChangeText={setZoneName}
              placeholder="Zone name"
            />
            <TextInput
              style={styles.input}
              value={zoneLoc}
              onChangeText={setZoneLoc}
              placeholder="Location description"
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setZoneModal(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={handleCreateZone}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={eqModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Register equipment</Text>
            <TextInput
              style={styles.input}
              value={eqCode}
              onChangeText={setEqCode}
              placeholder="Code (e.g. FIX-04)"
            />
            <TextInput
              style={styles.input}
              value={eqName}
              onChangeText={setEqName}
              placeholder="Equipment name"
            />
            <View style={styles.chipRow}>
              {EQUIP_TYPES.map((t) => (
                <Pressable
                  key={t}
                  style={[styles.chip, eqType === t && styles.chipActive]}
                  onPress={() => setEqType(t)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      eqType === t && styles.chipTextActive,
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setEqModal(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={handleCreateEquipment}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>Save</Text>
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
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  secondaryBtnText: { color: '#0F172A', fontSize: 11, fontWeight: '600' },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 6 },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  itemTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  itemSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  pill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: { fontSize: 10, fontWeight: '700', color: '#15803D' },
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
    gap: 10,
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
