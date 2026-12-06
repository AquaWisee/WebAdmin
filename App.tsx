import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Sidebar } from './src/components/Sidebar';
import { SidebarRouteId } from './src/navigation/sidebarItems';
import { AlertsScreen } from './src/screens/AlertsScreen';
import { AnalyticsCostsScreen } from './src/screens/AnalyticsCostsScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { DevicesScreen } from './src/screens/DevicesScreen';
import { FacilitiesEquipmentScreen } from './src/screens/FacilitiesEquipmentScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MonitoringRulesScreen } from './src/screens/MonitoringRulesScreen';
import {
  AiSummaryScreen,
  MaintenanceHistoryScreen,
  ReportsScreen,
  SensorAccuracyScreen,
  SettingsAuditScreen,
  WorkOrdersScreen,
} from './src/screens/PlaceholderScreens';
import { TanksPumpsScreen } from './src/screens/TanksPumpsScreen';
import { UsersScreen } from './src/screens/UsersScreen';
import { ZonesScreen } from './src/screens/ZonesScreen';
import { AuthContext, logoutSession } from './src/services/authApi';
import { fetchFacilities } from './src/services/dashboardApi';
import {
  clearSession,
  loadSession,
  saveSession,
} from './src/services/sessionStorage';
import { isWebStaffRole, TokenResponse } from './src/types/auth';
import { FacilityDto } from './src/types/dashboard';

export default function App() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [session, setSession] = useState<TokenResponse | null>(() => {
    const existing = loadSession();
    if (existing && isWebStaffRole(existing.user.role)) {
      return existing;
    }
    clearSession();
    return null;
  });

  const [activeRoute, setActiveRoute] = useState<SidebarRouteId>('dashboard');
  const [facilities, setFacilities] = useState<FacilityDto[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(
    null
  );
  const [openAlertCount, setOpenAlertCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLoginSuccess = (nextSession: TokenResponse) => {
    saveSession(nextSession);
    setSession(nextSession);
    setActiveRoute('dashboard');
  };

  const handleSignOut = useCallback(async () => {
    if (session?.refreshToken) {
      await logoutSession(session.refreshToken);
    }
    clearSession();
    setSession(null);
    setFacilities([]);
    setSelectedFacilityId(null);
    setOpenAlertCount(0);
    setMobileMenuOpen(false);
  }, [session?.refreshToken]);

  const handleSessionRefreshed = useCallback((nextSession: TokenResponse) => {
    saveSession(nextSession);
    setSession(nextSession);
  }, []);

  const handleSessionExpired = useCallback(() => {
    clearSession();
    setSession(null);
    setFacilities([]);
    setSelectedFacilityId(null);
  }, []);

  const authContext = useMemo<AuthContext | null>(() => {
    if (!session) return null;
    return {
      session,
      onSessionRefreshed: handleSessionRefreshed,
      onSessionExpired: handleSessionExpired,
    };
  }, [session, handleSessionRefreshed, handleSessionExpired]);

  const reloadFacilities = useCallback(() => {
    if (!authContext) return;
    fetchFacilities(authContext)
      .then((list) => {
        setFacilities(list);
        setSelectedFacilityId((prev) =>
          prev && list.some((f) => f.id === prev) ? prev : list[0]?.id ?? null
        );
      })
      .catch(() => {});
  }, [authContext]);

  useEffect(() => {
    reloadFacilities();
  }, [reloadFacilities]);

  if (!session || !authContext) {
    return (
      <>
        <StatusBar style="light" />
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </>
    );
  }

  const selectedFacility =
    facilities.find((f) => f.id === selectedFacilityId) ?? facilities[0] ?? null;

  const menuProps = {
    showMenuButton: !isDesktop,
    onOpenMenu: () => setMobileMenuOpen(true),
  };

  const renderScreen = () => {
    switch (activeRoute) {
      case 'dashboard':
        return (
          <DashboardScreen
            auth={authContext}
            facility={selectedFacility}
            onNavigate={setActiveRoute}
            onOpenAlertCountChange={setOpenAlertCount}
            {...menuProps}
          />
        );
      case 'zones':
        return (
          <ZonesScreen
            auth={authContext}
            facility={selectedFacility}
            {...menuProps}
          />
        );
      case 'tanks-pumps':
        return (
          <TanksPumpsScreen
            auth={authContext}
            facility={selectedFacility}
            {...menuProps}
          />
        );
      case 'alerts':
        return (
          <AlertsScreen
            auth={authContext}
            facility={selectedFacility}
            onOpenAlertCountChange={setOpenAlertCount}
            {...menuProps}
          />
        );
      case 'work-orders':
        return <WorkOrdersScreen {...menuProps} />;
      case 'maintenance-history':
        return <MaintenanceHistoryScreen {...menuProps} />;
      case 'analytics-costs':
        return (
          <AnalyticsCostsScreen
            auth={authContext}
            facility={selectedFacility}
            {...menuProps}
          />
        );
      case 'reports':
        return <ReportsScreen facility={selectedFacility} {...menuProps} />;
      case 'ai-summary':
        return <AiSummaryScreen facility={selectedFacility} {...menuProps} />;
      case 'monitoring-rules':
        return (
          <MonitoringRulesScreen
            auth={authContext}
            facility={selectedFacility}
            {...menuProps}
          />
        );
      case 'sensor-accuracy':
      case 'calibration':
        return (
          <SensorAccuracyScreen
            auth={authContext}
            facility={selectedFacility}
            {...menuProps}
          />
        );
      case 'devices':
        return (
          <DevicesScreen
            auth={authContext}
            facility={selectedFacility}
            {...menuProps}
          />
        );
      case 'facilities-equipment':
        return (
          <FacilitiesEquipmentScreen
            auth={authContext}
            facilities={facilities}
            selectedFacility={selectedFacility}
            onFacilitiesChanged={reloadFacilities}
            {...menuProps}
          />
        );
      case 'users':
        return (
          <UsersScreen
            auth={authContext}
            facilities={facilities}
            {...menuProps}
          />
        );
      case 'settings-audit':
        return <SettingsAuditScreen {...menuProps} />;
    }
  };

  return (
    <View style={styles.shell}>
      <StatusBar style="dark" />
      {isDesktop ? (
        <Sidebar
          user={session.user}
          facilities={facilities}
          selectedFacilityId={selectedFacility?.id ?? null}
          onSelectFacility={setSelectedFacilityId}
          activeRoute={activeRoute}
          onSelectRoute={setActiveRoute}
          openAlertCount={openAlertCount}
          onSignOut={handleSignOut}
        />
      ) : null}

      <View style={styles.main}>{renderScreen()}</View>

      {!isDesktop && mobileMenuOpen ? (
        <View style={styles.drawerOverlay}>
          <Sidebar
            user={session.user}
            facilities={facilities}
            selectedFacilityId={selectedFacility?.id ?? null}
            onSelectFacility={setSelectedFacilityId}
            activeRoute={activeRoute}
            onSelectRoute={setActiveRoute}
            openAlertCount={openAlertCount}
            onSignOut={handleSignOut}
            compact
            onCloseCompact={() => setMobileMenuOpen(false)}
          />
          <Pressable
            style={styles.drawerBackdrop}
            onPress={() => setMobileMenuOpen(false)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#F4F7FA',
    position: 'relative',
  },
  main: {
    flex: 1,
  },
  drawerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    zIndex: 100,
  },
  drawerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
});
