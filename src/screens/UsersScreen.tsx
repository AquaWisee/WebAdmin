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
  createUser,
  deactivateUser,
  fetchUsers,
  reactivateUser,
  updateUser,
} from '../services/aquawiseApi';
import { ApiRequestError, AuthContext } from '../services/authApi';
import { UserDto } from '../types/admin';
import { UserRole } from '../types/auth';
import { FacilityDto } from '../types/dashboard';

interface UsersScreenProps {
  auth: AuthContext;
  facilities: FacilityDto[];
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
}

const ROLES: UserRole[] = [
  'ADMIN',
  'FACILITY_MANAGER',
  'SUPERVISOR',
  'TECHNICIAN',
];

export function UsersScreen({
  auth,
  facilities,
  showMenuButton,
  onOpenMenu,
}: UsersScreenProps) {
  const [users, setUsers] = useState<UserDto[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserDto | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [employeeNo, setEmployeeNo] = useState('');
  const [role, setRole] = useState<UserRole>('SUPERVISOR');
  const [password, setPassword] = useState('');
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUsers(
        { q: search, role: roleFilter, pageSize: 50 },
        auth
      );
      setUsers(res.items);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to load users.'
      );
    } finally {
      setLoading(false);
    }
  }, [auth, roleFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setEmployeeNo('');
    setRole('SUPERVISOR');
    setPassword('');
    setSelectedFacilities(facilities.map((f) => f.id));
    setModalOpen(true);
  };

  const openEdit = (u: UserDto) => {
    setEditing(u);
    setFirstName(u.firstName);
    setLastName(u.lastName);
    setEmail(u.email);
    setPhone(u.phone ?? '');
    setEmployeeNo(u.employeeNo ?? '');
    setRole(u.role);
    setPassword('');
    setSelectedFacilities(u.facilityIds);
    setModalOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateUser(
          editing.id,
          {
            employeeNo: employeeNo.trim() || null,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
            phone: phone.trim() || null,
            role,
            facilityIds: selectedFacilities,
            newPassword: password.trim() ? password : null,
          },
          auth
        );
      } else {
        await createUser(
          {
            employeeNo: employeeNo.trim() || null,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
            phone: phone.trim() || null,
            role,
            password,
            facilityIds: selectedFacilities,
          },
          auth
        );
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to save user.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: UserDto) => {
    setError(null);
    try {
      if (u.status === 'ACTIVE') {
        await deactivateUser(u.id, auth);
      } else {
        await reactivateUser(u.id, auth);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to update user status.'
      );
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <PageHeader
        title="Users"
        subtitle="Accounts and roles · technicians sign in on the mobile app"
        showMenuButton={showMenuButton}
        onOpenMenu={onOpenMenu}
        rightContent={
          <Pressable style={styles.primaryBtn} onPress={openCreate}>
            <Text style={styles.primaryBtnText}>+ Add user</Text>
          </Pressable>
        }
      />

      <View style={styles.filterCard}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, email or employee no."
          placeholderTextColor="#94A3B8"
        />
        <View style={styles.chipRow}>
          <Pressable
            style={[styles.chip, roleFilter === '' && styles.chipActive]}
            onPress={() => setRoleFilter('')}
          >
            <Text
              style={[
                styles.chipText,
                roleFilter === '' && styles.chipTextActive,
              ]}
            >
              All roles
            </Text>
          </Pressable>
          {ROLES.map((r) => (
            <Pressable
              key={r}
              style={[styles.chip, roleFilter === r && styles.chipActive]}
              onPress={() => setRoleFilter(r)}
            >
              <Text
                style={[
                  styles.chipText,
                  roleFilter === r && styles.chipTextActive,
                ]}
              >
                {r}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading && users.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0E7490" />
        </View>
      ) : null}

      <View style={styles.card}>
        {users.map((u) => (
          <View key={u.id} style={styles.userRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {u.firstName.charAt(0)}
                {u.lastName.charAt(0)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{u.fullName}</Text>
              <Text style={styles.userEmail}>
                {u.email} {u.employeeNo ? `· ${u.employeeNo}` : ''}
              </Text>
            </View>
            <View style={[styles.pill, { backgroundColor: '#E0F2FE' }]}>
              <Text style={[styles.pillText, { color: '#0369A1' }]}>
                {u.role}
              </Text>
            </View>
            <View
              style={[
                styles.pill,
                {
                  backgroundColor:
                    u.status === 'ACTIVE' ? '#DCFCE7' : '#F1F5F9',
                },
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: u.status === 'ACTIVE' ? '#15803D' : '#64748B' },
                ]}
              >
                {u.status}
              </Text>
            </View>
            <View style={styles.actionsRow}>
              <Pressable style={styles.secondaryBtn} onPress={() => openEdit(u)}>
                <Text style={styles.secondaryBtnText}>Edit</Text>
              </Pressable>
              {u.id !== auth.session.user.id ? (
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => handleToggleStatus(u)}
                >
                  <Text style={styles.secondaryBtnText}>
                    {u.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      <Modal visible={modalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editing ? `Edit ${editing.fullName}` : 'Add user'}
            </Text>
            <View style={styles.row2}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First name"
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last name"
              />
            </View>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              autoCapitalize="none"
            />
            <View style={styles.row2}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone (optional)"
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={employeeNo}
                onChangeText={setEmployeeNo}
                placeholder="Employee no. (optional)"
              />
            </View>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder={
                editing
                  ? 'New password (leave blank to keep current)'
                  : 'Password (min 8 chars)'
              }
              secureTextEntry
            />
            <View style={styles.chipRow}>
              {ROLES.map((r) => (
                <Pressable
                  key={r}
                  style={[styles.chip, role === r && styles.chipActive]}
                  onPress={() => setRole(r)}
                >
                  <Text
                    style={[styles.chipText, role === r && styles.chipTextActive]}
                  >
                    {r}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.chipRow}>
              {facilities.map((f) => {
                const on = selectedFacilities.includes(f.id);
                return (
                  <Pressable
                    key={f.id}
                    style={[styles.chip, on && styles.chipActive]}
                    onPress={() =>
                      setSelectedFacilities((prev) =>
                        on ? prev.filter((x) => x !== f.id) : [...prev, f.id]
                      )
                    }
                  >
                    <Text
                      style={[styles.chipText, on && styles.chipTextActive]}
                    >
                      {f.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setModalOpen(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.primaryBtn}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>
                  {saving ? 'Saving...' : 'Save'}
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
  errorText: { color: '#B91C1C', fontSize: 12 },
  loadingWrap: { paddingVertical: 32, alignItems: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#0E7490',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  userName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  userEmail: { fontSize: 11, color: '#64748B' },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pillText: { fontSize: 10, fontWeight: '700' },
  actionsRow: { flexDirection: 'row', gap: 6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    gap: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  row2: { flexDirection: 'row', gap: 10 },
  input: {
    height: 40,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
});
