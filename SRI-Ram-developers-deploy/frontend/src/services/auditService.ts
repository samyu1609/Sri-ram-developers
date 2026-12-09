import { AuditLog } from '../types';
import { auditApi } from './api';
import { getActiveActor, readStoredList, writeStoredList } from '../utils/cleanStorage';
import { getAccessToken } from '../services/session';

const STORAGE_KEY = 'src_admin_audit_logs';

const loadLocalLogs = (): AuditLog[] => readStoredList<AuditLog>(STORAGE_KEY);
const saveLocalLogs = (list: AuditLog[]) => writeStoredList(STORAGE_KEY, list);

const getDeviceSummary = (): string => {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  if (ua.includes('Windows')) return 'Windows Browser';
  if (ua.includes('Mac')) return 'macOS Browser';
  if (ua.includes('Linux')) return 'Linux Browser';
  return 'Web Browser';
};

export const auditService = {
  getLogs: async (filters?: {
    module?: string;
    action?: string;
    search?: string;
    userQuery?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<AuditLog[]> => {
    let list = loadLocalLogs();

    if (typeof window !== 'undefined' && getAccessToken()) {
      try {
        const res = await auditApi.getLogs({ limit: 100 });
        if (Array.isArray(res) && res.length > 0) {
          const mapped: AuditLog[] = res.map((row) => ({
            id: `AUD-${row.id}`,
            date: row.created_at || new Date().toISOString(),
            user: row.user_id ? `User #${row.user_id}` : 'System',
            userId: row.user_id ? String(row.user_id) : 'SYSTEM',
            userRole: 'ADMIN',
            action: (row.action || 'UPDATE').toUpperCase() as AuditLog['action'],
            module: (row.entity_name || 'Settings') as AuditLog['module'],
            page: row.entity_name || 'System',
            description: `${row.action || 'Action'} on ${row.entity_name || 'record'} #${row.entity_id ?? ''}`.trim(),
            ipAddress: row.ip_address || 'Local',
            device: getDeviceSummary(),
            status: 'Success',
          }));
          const merged = new Map<string, AuditLog>();
          for (const item of mapped) merged.set(item.id, item);
          for (const item of list) merged.set(item.id, item);
          list = Array.from(merged.values());
        }
      } catch {
        // Endpoint may require admin session
      }
    }

    if (filters?.module && filters.module !== 'All') {
      list = list.filter((l) => l.module === filters.module);
    }
    if (filters?.action && filters.action !== 'All') {
      list = list.filter((l) => l.action === filters.action);
    }
    if (filters?.userQuery && filters.userQuery !== 'All') {
      const uq = filters.userQuery.toLowerCase();
      list = list.filter(
        (l) =>
          l.user.toLowerCase().includes(uq) ||
          (l.userId && l.userId.toLowerCase().includes(uq))
      );
    }
    if (filters?.fromDate) {
      list = list.filter((l) => l.date.slice(0, 10) >= filters.fromDate!);
    }
    if (filters?.toDate) {
      list = list.filter((l) => l.date.slice(0, 10) <= filters.toDate!);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (l) =>
          l.description.toLowerCase().includes(q) ||
          l.user.toLowerCase().includes(q) ||
          (l.userId && l.userId.toLowerCase().includes(q)) ||
          l.module.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q)
      );
    }
    return list;
  },

  logAction: async (
    action: AuditLog['action'],
    module: AuditLog['module'],
    description: string,
    status: AuditLog['status'] = 'Success',
    pageName?: string
  ): Promise<AuditLog> => {
    const actor = getActiveActor();
    const list = loadLocalLogs();
    const newLog: AuditLog = {
      id: `AUD-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString(),
      user: actor.name,
      userId: actor.username || actor.id,
      userRole: actor.role,
      action,
      module,
      page: pageName || module,
      description,
      ipAddress: 'Client Session',
      device: getDeviceSummary(),
      status,
    };
    list.unshift(newLog);
    saveLocalLogs(list.slice(0, 200));
    return newLog;
  },
};
