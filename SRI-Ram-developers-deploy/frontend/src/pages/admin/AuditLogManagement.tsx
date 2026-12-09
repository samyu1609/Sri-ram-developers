import React, { useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { ShieldCheck, History, Search, Filter, RefreshCw, Terminal } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { auditApi } from '@/services/api';

export const AuditLogManagement: React.FC = () => {
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');

  const { data: logs, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['auditLogs', actionFilter, entityFilter],
    queryFn: () =>
      auditApi.getLogs({
        action: actionFilter || undefined,
        entity_name: entityFilter || undefined,
        limit: 100,
      }),
  });

  const getActionBadge = (action: string) => {
    switch (action.toUpperCase()) {
      case 'CREATE':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'UPDATE':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'DELETE':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      case 'LOGIN':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title="Regulatory & System Audit Logs"
          subtitle="Immutable compliance audit trail tracking security events, financial ledger writes, and status transitions."
          breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Audit Trail' }]}
        />
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-navy-200 bg-white hover:bg-ivory-50 text-navy-800 font-semibold text-xs shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh Trail
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-navy-200 shadow-sm flex flex-wrap gap-4 items-center">
        <div className="flex items-center gap-2 text-xs font-bold text-navy-700">
          <Filter className="w-4 h-4 text-emerald-500" /> Filter Logs:
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-navy-200 text-xs text-navy-800 bg-ivory-50/50 focus:border-emerald-500 outline-none"
        >
          <option value="">All Actions</option>
          <option value="CREATE">CREATE</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
          <option value="LOGIN">LOGIN</option>
          <option value="APPROVE">APPROVE</option>
        </select>

        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-navy-200 text-xs text-navy-800 bg-ivory-50/50 focus:border-emerald-500 outline-none"
        >
          <option value="">All Entities</option>
          <option value="users">users</option>
          <option value="member_applications">member_applications</option>
          <option value="financial_transactions">financial_transactions</option>
          <option value="land_records">land_records</option>
          <option value="soil_test_requests">soil_test_requests</option>
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-2xl border border-navy-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-navy-100 flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold text-navy-950 flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-500" />
            Audit Ledger ({logs?.length || 0} entries)
          </h3>
          <span className="text-xs text-navy-500 font-medium">PostgreSQL 18.6 • Row-Level Immutability</span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-navy-400">Loading audit records from PostgreSQL...</div>
        ) : !logs || logs.length === 0 ? (
          <div className="p-12 text-center text-navy-500 space-y-2">
            <Terminal className="w-8 h-8 mx-auto text-navy-300" />
            <p className="font-semibold">No audit records match the selected filter criteria.</p>
            <p className="text-xs text-navy-400">All administrative operations automatically register to this ledger.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-ivory-50 text-navy-700 font-bold text-xs uppercase tracking-wider border-b border-navy-100">
                <tr>
                  <th className="py-4 px-6">Timestamp</th>
                  <th className="py-4 px-6">Action</th>
                  <th className="py-4 px-6">Entity Target</th>
                  <th className="py-4 px-6">Entity ID</th>
                  <th className="py-4 px-6">IP / Client</th>
                  <th className="py-4 px-6">Delta Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 font-sans">
                {logs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-ivory-50/50 transition-colors">
                    <td className="py-4 px-6 text-xs text-navy-600 font-mono whitespace-nowrap">
                      {log.created_at ? new Date(log.created_at).toLocaleString() : 'N/A'}
                    </td>
                    <td className="py-4 px-6">
                      <span className={`px-2 py-0.5 rounded text-xs font-bold border ${getActionBadge(log.action)}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-mono text-xs font-bold text-navy-900">
                      {log.entity_name}
                    </td>
                    <td className="py-4 px-6 font-mono text-xs text-navy-600 truncate max-w-[120px]">
                      {log.entity_id || 'System'}
                    </td>
                    <td className="py-4 px-6 text-xs font-mono text-navy-500">
                      {log.ip_address || '127.0.0.1'}
                    </td>
                    <td className="py-4 px-6 text-xs font-mono text-navy-600 max-w-xs truncate">
                      {log.new_values ? JSON.stringify(log.new_values) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

