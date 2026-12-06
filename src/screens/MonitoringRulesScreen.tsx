import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PageHeader } from '../components/PageHeader';
import {
  fetchEquipmentRules,
  fetchFacilityEquipment,
  fetchFacilityZones,
  fetchZoneRules,
  updateEquipmentRules,
  updateZoneRules,
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import {
  EquipmentDto,
  RuleDto,
  RuleInput,
  RuleParams,
  ZoneDto,
} from '../types/admin';
import { AlertSeverity, FacilityDto } from '../types/dashboard';

interface MonitoringRulesScreenProps {
  auth: AuthContext;
  facility: FacilityDto | null;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

type TargetRef =
  | { kind: 'zone'; id: string; label: string }
  | { kind: 'equipment'; id: string; label: string };

const RULE_TITLES: Record<string, { title: string; desc: string }> = {
  CONTINUOUS_FLOW: {
    title: 'Continuous flow',
    desc: 'Flow stays at or above the minimum with no break.',
  },
  AFTER_HOURS_FLOW: {
    title: 'After-hours flow',
    desc: 'Any flow during quiet hours for longer than the duration.',
  },
  HIGH_CONSUMPTION: {
    title: 'High consumption',
    desc: 'Zone total for the day goes over the daily limit.',
  },
  WATER_DETECTED: {
    title: 'Water detected',
    desc: 'Water-contact sensor stays wet for consecutive readings.',
  },
  LOW_TANK: {
    title: 'Low tank level',
    desc: 'Tank level drops at or below the low percentage.',
  },
  CRITICAL_TANK: {
    title: 'Critical tank level',
    desc: 'Tank level drops at or below the critical percentage.',
  },
  PUMP_LONG_RUN: {
    title: 'Pump long run',
    desc: 'Pump runs continuously past the configured minutes.',
  },
  PUMP_SHORT_CYCLING: {
    title: 'Pump short cycling',
    desc: 'Too many pump starts within the rolling window.',
  },
};

const SEVERITIES: AlertSeverity[] = ['LOW', 'MEDIUM', 'HIGH'];

export function MonitoringRulesScreen({
  auth,
  facility,
  showMenuButton,
  onOpenMenu,
}: MonitoringRulesScreenProps) {
  const canEdit = auth.session.user.role === 'FACILITY_MANAGER';

  const [targets, setTargets] = useState<TargetRef[]>([]);
  const [selected, setSelected] = useState<TargetRef | null>(null);
  const [quietStart, setQuietStart] = useState('');
  const [quietEnd, setQuietEnd] = useState('');
  const [dailyLimit, setDailyLimit] = useState('');
  const [rules, setRules] = useState<RuleDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!facility) return;
    let cancelled = false;
    Promise.all([
      fetchFacilityZones(facility.id, auth),
      fetchFacilityEquipment(facility.id, auth),
    ])
      .then(([zones, eq]) => {
        if (cancelled) return;
        const list: TargetRef[] = [
          ...zones.map((z: ZoneDto) => ({
            kind: 'zone' as const,
            id: z.id,
            label: z.name,
          })),
          ...eq
            .filter((e: EquipmentDto) => e.type === 'TANK' || e.type === 'PUMP')
            .map((e: EquipmentDto) => ({
              kind: 'equipment' as const,
              id: e.id,
              label: `${e.code} ${e.name}`,
            })),
        ];
        setTargets(list);
        setSelected((prev) =>
          prev && list.some((x) => x.id === prev.id) ? prev : list[0] ?? null
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiRequestError ? err.message : 'Failed to load targets.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [auth, facility]);

  const loadRules = useCallback(async () => {
    if (!selected) return;
    setLoading(true);
    setError(null);
    setSavedNotice(null);
    try {
      if (selected.kind === 'zone') {
        const dto = await fetchZoneRules(selected.id, auth);
        setQuietStart(dto.quietHoursStart ?? '');
        setQuietEnd(dto.quietHoursEnd ?? '');
        setDailyLimit(
          dto.dailyLimitLiters !== null ? String(dto.dailyLimitLiters) : ''
        );
        setRules(dto.rules);
      } else {
        const dto = await fetchEquipmentRules(selected.id, auth);
        setRules(dto.rules);
      }
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to load rules.'
      );
    } finally {
      setLoading(false);
    }
  }, [auth, selected]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const updateRule = (ruleKey: string, patch: Partial<RuleDto>) => {
    setRules((prev) =>
      prev.map((r) => (r.rule === ruleKey ? { ...r, ...patch } : r))
    );
  };

  const updateParam = (
    ruleKey: string,
    key: keyof RuleParams,
    raw: string
  ) => {
    const num = raw.trim() === '' ? null : Number(raw);
    setRules((prev) =>
      prev.map((r) =>
        r.rule === ruleKey
          ? {
              ...r,
              params: {
                ...r.params,
                [key]: num !== null && !Number.isNaN(num) ? num : null,
              },
            }
          : r
      )
    );
  };

  const handleSave = async () => {
    if (!selected || !canEdit) return;
    setSaving(true);
    setError(null);
    setSavedNotice(null);

    const payloadRules: RuleInput[] = rules.map((r) => ({
      rule: r.rule,
      enabled: r.enabled,
      severity: r.severity,
      params: r.params,
    }));

    try {
      if (selected.kind === 'zone') {
        const parsedLimit =
          dailyLimit.trim() === '' ? null : Number(dailyLimit.trim());
        const updated = await updateZoneRules(
          selected.id,
          {
            quietHoursStart: quietStart.trim() || null,
            quietHoursEnd: quietEnd.trim() || null,
            dailyLimitLiters:
              parsedLimit !== null && !Number.isNaN(parsedLimit)
                ? parsedLimit
                : null,
            rules: payloadRules,
          },
          auth
        );
        setRules(updated.rules);
      } else {
        const updated = await updateEquipmentRules(
          selected.id,
          payloadRules,
          auth
        );
        setRules(updated.rules);
      }
      setSavedNotice('Rules saved and monitoring cache refreshed.');
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to save rules.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!facility) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.muted}>Select a facility to configure rules.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Monitoring Rules"
        subtitle="Thresholds and quiet hours per zone and equipment · changes go to audit log"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          canEdit ? (
            <Pressable
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'Saving...' : 'Save changes'}
              </Text>
            </Pressable>
          ) : null
        }
      />

      {!canEdit ? (
        <View style={styles.infoBanner}>
          <Text style={styles.infoText}>
            Read-only view: the backend restricts rule edits (`PUT /api/.../rules`)
            to Facility Managers.
          </Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {savedNotice ? (
        <View style={styles.successBanner}>
          <Text style={styles.successText}>{savedNotice}</Text>
        </View>
      ) : null}

      {/* Target Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.tabRow}>
          {targets.map((t) => {
            const active = selected?.id === t.id;
            return (
              <Pressable
                key={t.id}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setSelected(t)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0E7490" />
        </View>
      ) : null}

      {/* Zone Quiet Hours & Daily Limit */}
      {selected?.kind === 'zone' && !loading ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Zone schedule & daily limit</Text>
          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <Text style={styles.label}>Quiet hours start (HH:mm)</Text>
              <TextInput
                style={styles.input}
                value={quietStart}
                onChangeText={setQuietStart}
                placeholder="22:00"
                editable={canEdit}
              />
            </View>
            <View style={styles.fieldCol}>
              <Text style={styles.label}>Quiet hours end (HH:mm)</Text>
              <TextInput
                style={styles.input}
                value={quietEnd}
                onChangeText={setQuietEnd}
                placeholder="06:00"
                editable={canEdit}
              />
            </View>
            <View style={styles.fieldCol}>
              <Text style={styles.label}>Daily limit (L/day)</Text>
              <TextInput
                style={styles.input}
                value={dailyLimit}
                onChangeText={setDailyLimit}
                placeholder="800"
                keyboardType="numeric"
                editable={canEdit}
              />
            </View>
          </View>
        </View>
      ) : null}

      {/* Rule Cards */}
      <View style={styles.cardList}>
        {rules.map((r) => {
          const meta = RULE_TITLES[r.rule] ?? { title: r.rule, desc: '' };
          return (
            <View key={r.rule} style={styles.ruleCard}>
              <View style={styles.ruleTop}>
                <Switch
                  value={r.enabled}
                  onValueChange={(v) => updateRule(r.rule, { enabled: v })}
                  disabled={!canEdit}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.ruleTitle}>
                    {meta.title}{' '}
                    <Text style={styles.ruleKey}>{r.rule}</Text>
                  </Text>
                  <Text style={styles.ruleDesc}>{meta.desc}</Text>
                </View>

                <View style={styles.sevGroup}>
                  {SEVERITIES.map((s) => {
                    const active = r.severity === s;
                    return (
                      <Pressable
                        key={s}
                        style={[styles.sevBtn, active && styles.sevBtnActive]}
                        onPress={() =>
                          canEdit && updateRule(r.rule, { severity: s })
                        }
                      >
                        <Text
                          style={[
                            styles.sevText,
                            active && styles.sevTextActive,
                          ]}
                        >
                          {s}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.paramsRow}>
                {r.rule === 'CONTINUOUS_FLOW' || r.rule === 'AFTER_HOURS_FLOW' ? (
                  <>
                    <View style={styles.paramField}>
                      <Text style={styles.paramLabel}>Min flow (L/min)</Text>
                      <TextInput
                        style={styles.paramInput}
                        value={
                          r.params.minFlowLpm !== null &&
                          r.params.minFlowLpm !== undefined
                            ? String(r.params.minFlowLpm)
                            : ''
                        }
                        onChangeText={(v) => updateParam(r.rule, 'minFlowLpm', v)}
                        keyboardType="numeric"
                        editable={canEdit}
                      />
                    </View>
                    <View style={styles.paramField}>
                      <Text style={styles.paramLabel}>Duration (min)</Text>
                      <TextInput
                        style={styles.paramInput}
                        value={
                          r.params.minutes !== null && r.params.minutes !== undefined
                            ? String(r.params.minutes)
                            : ''
                        }
                        onChangeText={(v) => updateParam(r.rule, 'minutes', v)}
                        keyboardType="numeric"
                        editable={canEdit}
                      />
                    </View>
                    <View style={styles.paramField}>
                      <Text style={styles.paramLabel}>Break (min)</Text>
                      <TextInput
                        style={styles.paramInput}
                        value={
                          r.params.breakMinutes !== null &&
                          r.params.breakMinutes !== undefined
                            ? String(r.params.breakMinutes)
                            : ''
                        }
                        onChangeText={(v) => updateParam(r.rule, 'breakMinutes', v)}
                        keyboardType="numeric"
                        editable={canEdit}
                      />
                    </View>
                  </>
                ) : null}

                {r.rule === 'WATER_DETECTED' ? (
                  <View style={styles.paramField}>
                    <Text style={styles.paramLabel}>Consecutive wet readings</Text>
                    <TextInput
                      style={styles.paramInput}
                      value={
                        r.params.consecutiveWet !== null &&
                        r.params.consecutiveWet !== undefined
                          ? String(r.params.consecutiveWet)
                          : ''
                      }
                      onChangeText={(v) => updateParam(r.rule, 'consecutiveWet', v)}
                      keyboardType="numeric"
                      editable={canEdit}
                    />
                  </View>
                ) : null}

                {r.rule === 'LOW_TANK' || r.rule === 'CRITICAL_TANK' ? (
                  <View style={styles.paramField}>
                    <Text style={styles.paramLabel}>Level (%)</Text>
                    <TextInput
                      style={styles.paramInput}
                      value={
                        r.params.levelPct !== null &&
                        r.params.levelPct !== undefined
                          ? String(r.params.levelPct)
                          : ''
                      }
                      onChangeText={(v) => updateParam(r.rule, 'levelPct', v)}
                      keyboardType="numeric"
                      editable={canEdit}
                    />
                  </View>
                ) : null}

                {r.rule === 'PUMP_LONG_RUN' ? (
                  <View style={styles.paramField}>
                    <Text style={styles.paramLabel}>Max run (min)</Text>
                    <TextInput
                      style={styles.paramInput}
                      value={
                        r.params.minutes !== null && r.params.minutes !== undefined
                          ? String(r.params.minutes)
                          : ''
                      }
                      onChangeText={(v) => updateParam(r.rule, 'minutes', v)}
                      keyboardType="numeric"
                      editable={canEdit}
                    />
                  </View>
                ) : null}

                {r.rule === 'PUMP_SHORT_CYCLING' ? (
                  <>
                    <View style={styles.paramField}>
                      <Text style={styles.paramLabel}>Max starts</Text>
                      <TextInput
                        style={styles.paramInput}
                        value={
                          r.params.maxStarts !== null &&
                          r.params.maxStarts !== undefined
                            ? String(r.params.maxStarts)
                            : ''
                        }
                        onChangeText={(v) => updateParam(r.rule, 'maxStarts', v)}
                        keyboardType="numeric"
                        editable={canEdit}
                      />
                    </View>
                    <View style={styles.paramField}>
                      <Text style={styles.paramLabel}>Window (min)</Text>
                      <TextInput
                        style={styles.paramInput}
                        value={
                          r.params.windowMinutes !== null &&
                          r.params.windowMinutes !== undefined
                            ? String(r.params.windowMinutes)
                            : ''
                        }
                        onChangeText={(v) => updateParam(r.rule, 'windowMinutes', v)}
                        keyboardType="numeric"
                        editable={canEdit}
                      />
                    </View>
                  </>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F7FA' },
  content: { padding: 24, gap: 14 },
  emptyRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  muted: { fontSize: 12, color: '#64748B' },
  saveBtn: {
    backgroundColor: '#0E7490',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  infoBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    padding: 12,
  },
  infoText: { color: '#1E40AF', fontSize: 12 },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 12 },
  successBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 12,
  },
  successText: { color: '#047857', fontSize: 12, fontWeight: '600' },
  tabRow: { flexDirection: 'row', gap: 8 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabActive: { backgroundColor: '#0E7490', borderColor: '#0E7490' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  loadingWrap: { paddingVertical: 32, alignItems: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  fieldCol: { flex: 1, minWidth: 160, gap: 4 },
  label: { fontSize: 11, fontWeight: '600', color: '#475569' },
  input: {
    height: 38,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  cardList: { gap: 12 },
  ruleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  ruleTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  ruleTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  ruleKey: { fontSize: 10, fontWeight: '600', color: '#64748B' },
  ruleDesc: { fontSize: 12, color: '#64748B', marginTop: 2 },
  sevGroup: { flexDirection: 'row', gap: 4 },
  sevBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  sevBtnActive: { backgroundColor: '#0E7490' },
  sevText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  sevTextActive: { color: '#FFFFFF' },
  paramsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  paramField: { minWidth: 130, gap: 4 },
  paramLabel: { fontSize: 11, color: '#64748B' },
  paramInput: {
    height: 36,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
});
