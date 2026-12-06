import { WebStaffRole } from '../types/auth';

export type SidebarRouteId =
  | 'dashboard'
  | 'zones'
  | 'tanks-pumps'
  | 'alerts'
  | 'work-orders'
  | 'maintenance-history'
  | 'analytics-costs'
  | 'reports'
  | 'ai-summary'
  | 'monitoring-rules'
  | 'sensor-accuracy'
  | 'calibration'
  | 'devices'
  | 'facilities-equipment'
  | 'users'
  | 'settings-audit';

export interface SidebarItem {
  id: SidebarRouteId;
  label: string;
  icon: string;
  roles?: readonly WebStaffRole[];
}

export interface SidebarSection {
  title: string;
  items: SidebarItem[];
  roles?: readonly WebStaffRole[];
}

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    title: 'MONITOR',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: '⊞' },
      { id: 'zones', label: 'Zones', icon: '◎' },
      { id: 'tanks-pumps', label: 'Tanks & Pumps', icon: '◫' },
      { id: 'alerts', label: 'Alerts', icon: '◬' },
    ],
  },
  {
    title: 'MAINTENANCE',
    items: [
      { id: 'work-orders', label: 'Work Orders', icon: '⚒' },
      { id: 'maintenance-history', label: 'Maintenance History', icon: '◷' },
    ],
  },
  {
    title: 'INSIGHTS',
    items: [
      { id: 'analytics-costs', label: 'Analytics & Costs', icon: '▥' },
      { id: 'reports', label: 'Reports', icon: '▤' },
      { id: 'ai-summary', label: 'AI Summary', icon: '✦' },
    ],
  },
  {
    title: 'CONFIGURE',
    roles: ['ADMIN', 'FACILITY_MANAGER'],
    items: [
      { id: 'monitoring-rules', label: 'Monitoring Rules', icon: '☷' },
      { id: 'sensor-accuracy', label: 'Sensor Accuracy', icon: '◔' },
    ],
  },
  {
    title: 'SYSTEM SETUP',
    roles: ['ADMIN'],
    items: [
      { id: 'calibration', label: 'Calibration & Accuracy', icon: '◔' },
      { id: 'devices', label: 'Devices', icon: '⚙' },
      { id: 'facilities-equipment', label: 'Facilities & Equipment', icon: '▣' },
      { id: 'users', label: 'Users', icon: '◉' },
      { id: 'settings-audit', label: 'Settings & Audit Log', icon: '☼' },
    ],
  },
];

export function getVisibleSections(role: WebStaffRole): SidebarSection[] {
  return SIDEBAR_SECTIONS.filter(
    (section) => !section.roles || section.roles.includes(role)
  ).map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => !item.roles || item.roles.includes(role)
    ),
  }));
}
