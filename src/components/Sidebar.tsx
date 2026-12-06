import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AuthUser, UserRole, WebStaffRole } from '../types/auth';
import { FacilityDto } from '../types/dashboard';
import { getVisibleSections, SidebarRouteId } from '../navigation/sidebarItems';

interface SidebarProps {
  user: AuthUser;
  facilities: FacilityDto[];
  selectedFacilityId: string | null;
  onSelectFacility: (facilityId: string) => void;
  activeRoute: SidebarRouteId;
  onSelectRoute: (route: SidebarRouteId) => void;
  openAlertCount: number;
  onSignOut: () => void;
  compact?: boolean;
  onCloseCompact?: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  FACILITY_MANAGER: 'Facility Manager',
  SUPERVISOR: 'Supervisor',
  TECHNICIAN: 'Technician',
};

function getInitials(firstName: string, lastName: string): string {
  const f = firstName.trim().charAt(0).toUpperCase();
  const l = lastName.trim().charAt(0).toUpperCase();
  return `${f}${l}` || 'AW';
}

export function Sidebar({
  user,
  facilities,
  selectedFacilityId,
  onSelectFacility,
  activeRoute,
  onSelectRoute,
  openAlertCount,
  onSignOut,
  compact,
  onCloseCompact,
}: SidebarProps) {
  const [facilityMenuOpen, setFacilityMenuOpen] = useState(false);

  const selectedFacility =
    facilities.find((f) => f.id === selectedFacilityId) ?? facilities[0] ?? null;

  const sections = getVisibleSections(user.role as WebStaffRole);

  return (
    <View style={[styles.sidebar, compact && styles.sidebarCompact]}>
      {/* Brand */}
      <View style={styles.brandRow}>
        <View style={styles.brandLogo}>
          <Text style={styles.brandLogoDrop}>💧</Text>
        </View>
        <View style={styles.brandTextWrap}>
          <Text style={styles.brandTitle}>AQUAWISE</Text>
          <Text style={styles.brandSub}>Water monitoring</Text>
        </View>
        {compact && onCloseCompact ? (
          <Pressable onPress={onCloseCompact} style={styles.closeBtn} hitSlop={8}>
            <Text style={styles.closeBtnText}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Facility Switcher */}
      <View style={styles.facilityBoxWrap}>
        <Pressable
          style={styles.facilityBox}
          onPress={() => {
            if (facilities.length > 0) setFacilityMenuOpen((prev) => !prev);
          }}
        >
          <View style={styles.facilityTextCol}>
            <Text style={styles.facilityLabel}>FACILITY</Text>
            <Text style={styles.facilityName} numberOfLines={1}>
              {selectedFacility ? selectedFacility.name : 'No facilities'}
            </Text>
          </View>
          <Text style={styles.facilityChevron}>
            {facilityMenuOpen ? '▴' : '▾'}
          </Text>
        </Pressable>

        {facilityMenuOpen && facilities.length > 0 ? (
          <View style={styles.facilityDropdown}>
            {facilities.map((facility) => {
              const selected = facility.id === selectedFacility?.id;
              return (
                <Pressable
                  key={facility.id}
                  style={[
                    styles.facilityOption,
                    selected && styles.facilityOptionSelected,
                  ]}
                  onPress={() => {
                    onSelectFacility(facility.id);
                    setFacilityMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.facilityOptionText,
                      selected && styles.facilityOptionTextSelected,
                    ]}
                    numberOfLines={1}
                  >
                    {facility.name}
                  </Text>
                  <Text style={styles.facilityOptionCode}>{facility.code}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Navigation Sections */}
      <ScrollView
        style={styles.navScroll}
        contentContainerStyle={styles.navContent}
        showsVerticalScrollIndicator={false}
      >
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.items.map((item) => {
              const active = item.id === activeRoute;
              const showBadge = item.id === 'alerts' && openAlertCount > 0;
              return (
                <Pressable
                  key={item.id}
                  style={({ pressed }) => [
                    styles.navItem,
                    active && styles.navItemActive,
                    pressed && !active && styles.navItemHover,
                  ]}
                  onPress={() => {
                    onSelectRoute(item.id);
                    onCloseCompact?.();
                  }}
                  accessibilityRole="button"
                >
                  <View style={styles.navItemLeft}>
                    <Text
                      style={[
                        styles.navIcon,
                        active && styles.navIconActive,
                      ]}
                    >
                      {item.icon}
                    </Text>
                    <Text
                      style={[
                        styles.navLabel,
                        active && styles.navLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </View>
                  {showBadge ? (
                    <View style={styles.alertBadge}>
                      <Text style={styles.alertBadgeText}>
                        {openAlertCount > 99 ? '99+' : openAlertCount}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {/* User Footer */}
      <View style={styles.userFooter}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {getInitials(user.firstName, user.lastName)}
          </Text>
        </View>
        <View style={styles.userMeta}>
          <Text style={styles.userName} numberOfLines={1}>
            {user.fullName}
          </Text>
          <Text style={styles.userRole} numberOfLines={1}>
            {ROLE_LABELS[user.role]}
          </Text>
        </View>
        <Pressable
          onPress={onSignOut}
          style={styles.logoutBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <Text style={styles.logoutIcon}>↪</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 240,
    backgroundColor: '#0B1B2B',
    borderRightWidth: 1,
    borderRightColor: '#13283D',
    justifyContent: 'space-between',
    height: '100%',
  },
  sidebarCompact: {
    width: 272,
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 10,
  },
  brandLogo: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#0E7490',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogoDrop: {
    fontSize: 16,
  },
  brandTextWrap: {
    flex: 1,
  },
  brandTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  brandSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    color: '#CBD5E1',
    fontSize: 16,
  },
  facilityBoxWrap: {
    paddingHorizontal: 12,
    marginBottom: 8,
    zIndex: 20,
  },
  facilityBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#12263A',
    borderWidth: 1,
    borderColor: '#1E3A54',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  facilityTextCol: {
    flex: 1,
    marginRight: 8,
  },
  facilityLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#64748B',
    marginBottom: 2,
  },
  facilityName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F1F5F9',
  },
  facilityChevron: {
    color: '#94A3B8',
    fontSize: 12,
  },
  facilityDropdown: {
    marginTop: 4,
    backgroundColor: '#12263A',
    borderWidth: 1,
    borderColor: '#1E3A54',
    borderRadius: 10,
    overflow: 'hidden',
  },
  facilityOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#173049',
  },
  facilityOptionSelected: {
    backgroundColor: '#163A59',
  },
  facilityOptionText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  facilityOptionTextSelected: {
    color: '#38BDF8',
  },
  facilityOptionCode: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 1,
  },
  navScroll: {
    flex: 1,
  },
  navContent: {
    paddingHorizontal: 10,
    paddingBottom: 16,
  },
  section: {
    marginTop: 14,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#64748B',
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 2,
  },
  navItemActive: {
    backgroundColor: '#13314C',
  },
  navItemHover: {
    backgroundColor: '#10263B',
  },
  navItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  navIcon: {
    fontSize: 13,
    color: '#94A3B8',
    width: 16,
    textAlign: 'center',
  },
  navIconActive: {
    color: '#38BDF8',
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#CBD5E1',
    flex: 1,
  },
  navLabelActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  alertBadge: {
    backgroundColor: '#EF4444',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  userFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#13283D',
    gap: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0E7490',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  userMeta: {
    flex: 1,
  },
  userName: {
    color: '#F1F5F9',
    fontSize: 12,
    fontWeight: '600',
  },
  userRole: {
    color: '#94A3B8',
    fontSize: 11,
  },
  logoutBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#12263A',
  },
  logoutIcon: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '600',
  },
});
