import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  KpiGrid,
  FilterBar,
  FilterSelect,
  BulkActionBar,
  DataTable,
  DataColumn,
  RowActions,
  Pagination,
  ConfirmModal,
  StatusBadge,
  usePt,
} from '@/components/portal';
import { RecordPdfPreview } from '@/components/enterprise/RecordPdfPreview';
import { useToast } from '@/context/ToastContext';
import { auditService } from '@/services/auditService';
import { normalizeRole } from '@/services/permissionService';
import { userService } from '@/services/userService';
import { User } from '@/types';
import { formatDate, formatDateTime } from '@/utils/formatters';
import { UserFormModal, UserFormMode } from './UserFormModal';
import { UserReportView } from './UserReportView';
import { exportUsersExcel, printCorporateUserReport } from './userReportUtils';

type PageViewMode = 'list' | 'create' | 'edit' | 'view' | 'report';

export const UsersPage: React.FC = () => {
  const { pt, tx } = usePt();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(true);
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [viewMode, setViewMode] = useState<PageViewMode>('list');
  const [activeUser, setActiveUser] = useState<User | null>(null);

  const toast = useToast();

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    type: 'warning' | 'approve' | 'reject' | 'delete';
    title: string;
    message: string;
    action: () => Promise<void>;
  }>({
    isOpen: false,
    type: 'warning',
    title: '',
    message: '',
    action: async () => {},
  });

  const loadUsers = async () => {
    setLoading(true);
    const data = await userService.getAllUsers();
    setUsers(data);
    setLoading(false);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter, pageSize]);

  const metrics = useMemo(() => {
    const countByRole = (r: 'ADMIN' | 'DIRECTOR' | 'STAFF' | 'CUSTOMER') =>
      users.filter((u) => normalizeRole(u.role) === r).length;
    const activeCount = users.filter((u) => u.status === 'Active').length;
    return {
      total: users.length,
      admin: countByRole('ADMIN'),
      director: countByRole('DIRECTOR'),
      staff: countByRole('STAFF'),
      customer: countByRole('CUSTOMER'),
      active: activeCount,
      inactiveOrSuspended: users.length - activeCount,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q);
      const matchesRole = roleFilter === 'All' || normalizeRole(u.role) === roleFilter;
      const matchesStatus = statusFilter === 'All' || u.status === statusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportTargetUsers = useMemo(() => {
    if (selectedIds.length > 0) {
      return filteredUsers.filter((u) => selectedIds.includes(u.id));
    }
    return filteredUsers;
  }, [filteredUsers, selectedIds]);

  const handleCreateOrUpdate = async (userData: Partial<User>) => {
    if (viewMode === 'edit' && activeUser) {
      await userService.updateUser(activeUser.id, userData);
      await auditService.logAction('UPDATE', 'Users', `Updated user details for ${userData.name}`);
      toast.success(tx('User account updated successfully'));
    } else {
      await userService.createUser(userData as any);
      await auditService.logAction(
        'CREATE',
        'Users',
        `Created new system user ${userData.name} (${userData.role})`
      );
      toast.success(tx('New system user created successfully'));
    }
    await loadUsers();
    setActiveUser(null);
    setViewMode('list');
  };

  const handleToggleStatus = (user: User) => {
    const isActivating = user.status !== 'Active';
    setConfirmDialog({
      isOpen: true,
      type: isActivating ? 'approve' : 'warning',
      title: isActivating ? `Activate ${user.name}?` : `Suspend ${user.name}?`,
      message: `Are you sure you want to ${isActivating ? 'activate' : 'suspend'} portal access for ${user.name} (${normalizeRole(user.role)})?`,
      action: async () => {
        await userService.toggleUserStatus(user.id);
        await auditService.logAction(
          'UPDATE',
          'Users',
          `Toggled status of ${user.name} to ${isActivating ? 'Active' : 'Suspended'}`
        );
        toast.success(`User status updated to ${isActivating ? tx('Active') : tx('Suspended')}`);
        loadUsers();
      },
    });
  };

  const handleResetPassword = (user: User) => {
    setConfirmDialog({
      isOpen: true,
      type: 'warning',
      title: `Reset Password for ${user.name}?`,
      message: `A secure password reset token will be dispatched to ${user.email}.`,
      action: async () => {
        await userService.resetPassword(user.id, 'SriRam@2026');
        await auditService.logAction('UPDATE', 'Users', `Dispatched password reset token for ${user.email}`);
        toast.success(`Password reset token sent to ${user.email}`);
      },
    });
  };

  const nextUserIdPreview = `USR-STF-${String(users.length + 1).padStart(3, '0')}`;

  const kpiCards = [
    {
      id: 'all',
      label: pt('portal.users.kpi.total', 'Total Users'),
      value: metrics.total,
      sub: 'All accounts',
      icon: Users,
      accent: 'brand' as const,
      isActive: roleFilter === 'All' && statusFilter === 'All',
      onClick: () => {
        setRoleFilter('All');
        setStatusFilter('All');
      },
    },
    {
      id: 'ADMIN',
      label: pt('portal.users.kpi.admin', 'Administrators'),
      value: metrics.admin,
      sub: 'Full governance',
      icon: ShieldCheck,
      accent: 'teal' as const,
      isActive: roleFilter === 'ADMIN',
      onClick: () => setRoleFilter((prev) => (prev === 'ADMIN' ? 'All' : 'ADMIN')),
    },
    {
      id: 'DIRECTOR',
      label: pt('portal.users.kpi.director', 'Directors'),
      value: metrics.director,
      sub: 'Board monitoring',
      icon: Shield,
      accent: 'amber' as const,
      isActive: roleFilter === 'DIRECTOR',
      onClick: () => setRoleFilter((prev) => (prev === 'DIRECTOR' ? 'All' : 'DIRECTOR')),
    },
    {
      id: 'STAFF',
      label: pt('portal.users.kpi.staff', 'Staff Operators'),
      value: metrics.staff,
      sub: 'Operations team',
      icon: UserCheck,
      accent: 'blue' as const,
      isActive: roleFilter === 'STAFF',
      onClick: () => setRoleFilter((prev) => (prev === 'STAFF' ? 'All' : 'STAFF')),
    },
    {
      id: 'Active',
      label: pt('portal.users.kpi.active', 'Active Status'),
      value: metrics.active,
      sub: `${metrics.inactiveOrSuspended} suspended`,
      icon: CheckCircle2,
      accent: 'slate' as const,
      isActive: statusFilter === 'Active',
      onClick: () => setStatusFilter((prev) => (prev === 'Active' ? 'All' : 'Active')),
    },
  ];

  const columns: DataColumn<User>[] = [
    {
      key: 'id',
      header: pt('portal.users.th.idDate', 'User ID & Date'),
      width: '160px',
      render: (u) => (
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-brand-50 border border-brand-200 font-mono font-bold text-[11px] text-brand-800">
            {u.id}
          </span>
          <div className="font-mono text-[11px] font-medium text-slate-600 mt-1">
            {formatDate(u.createdDate)}
          </div>
        </div>
      ),
    },
    {
      key: 'name',
      header: pt('portal.users.th.nameDept', 'Name & Department'),
      render: (u) => (
        <div>
          <div className="font-bold text-slate-950 text-[13px]">{u.name}</div>
          <div className="text-[11px] text-slate-600">{u.department || 'Operations'}</div>
        </div>
      ),
    },
    {
      key: 'email',
      header: pt('portal.users.th.contact', 'Contact Details'),
      render: (u) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{u.email}</div>
          <div className="text-[11px] font-mono text-slate-500">{u.phone}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: pt('portal.users.th.role', 'Role'),
      width: '110px',
      render: (u) => (
        <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
          {normalizeRole(u.role)}
        </span>
      ),
    },
    {
      key: 'status',
      header: pt('portal.users.th.status', 'Status & Last Login'),
      align: 'center',
      width: '150px',
      render: (u) => (
        <div className="flex flex-col items-center gap-1">
          <StatusBadge status={u.status} />
          <span className="text-[10px] font-mono text-slate-500">
            {u.lastLogin === 'Never' ? tx('Never') : formatDate(u.lastLogin)}
          </span>
        </div>
      ),
    },
  ];

  if (viewMode === 'view' && activeUser) {
    const role = normalizeRole(activeUser.role);
    return (
      <RecordPdfPreview
        title={tx('User Account Details')}
        subtitle={`${activeUser.name} • ${activeUser.id}`}
        reportCode={`USR-${activeUser.id}`}
        onBack={() => {
          setActiveUser(null);
          setViewMode('list');
        }}
        onEdit={() => setViewMode('edit')}
        sections={[
          {
            heading: tx('Account Information'),
            fields: [
              { label: tx('User ID'), value: activeUser.id },
              { label: tx('Full Name'), value: activeUser.name },
              { label: tx('Role'), value: role },
              { label: tx('Department'), value: activeUser.department || 'Operations' },
              { label: tx('Account Status'), value: activeUser.status },
            ],
          },
          {
            heading: tx('Contact Details'),
            fields: [
              { label: tx('Email Address'), value: activeUser.email },
              { label: tx('Mobile Number'), value: activeUser.phone },
            ],
          },
          {
            heading: tx('Access & Activity'),
            fields: [
              { label: tx('Membership Tier'), value: activeUser.membershipLevel || tx('Staff / Board') },
              { label: tx('Created Date'), value: formatDate(activeUser.createdDate) },
              {
                label: tx('Last Login'),
                value: activeUser.lastLogin === 'Never' ? tx('Never') : formatDateTime(activeUser.lastLogin),
              },
            ],
          },
        ]}
      />
    );
  }

  if (viewMode === 'create' || viewMode === 'edit') {
    return (
      <>
        <UserFormModal
          mode={viewMode as UserFormMode}
          editingUser={viewMode === 'create' ? null : activeUser}
          nextUserIdPreview={nextUserIdPreview}
          onCancel={() => {
            setActiveUser(null);
            setViewMode('list');
          }}
          onSubmit={handleCreateOrUpdate}
          onSwitchToEdit={() => setViewMode('edit')}
          onResetPassword={handleResetPassword}
        />
        <ConfirmModal
          isOpen={confirmDialog.isOpen}
          type={confirmDialog.type}
          onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={async () => {
            await confirmDialog.action();
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          }}
          title={confirmDialog.title}
          message={confirmDialog.message}
        />
      </>
    );
  }

  if (viewMode === 'report') {
    return (
      <UserReportView
        users={exportTargetUsers}
        filters={{ role: roleFilter, status: statusFilter, search }}
        onBack={() => setViewMode('list')}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<Users className="w-5 h-5" />}
        title={pt('portal.users.title', 'Users & Roles Master')}
        subtitle={pt('portal.users.subtitle', 'Manage Administrators, Directors, Staff & Member role access across the portal.')}
        searchOpen={showSearchBar}
        onToggleSearch={() => setShowSearchBar((prev) => !prev)}
        onPdfReport={() => setViewMode('report')}
        onExcelExport={() => {
          exportUsersExcel(exportTargetUsers);
          toast.success(`Exported ${exportTargetUsers.length} user record(s) to Excel CSV`);
        }}
        onPrintReport={() =>
          printCorporateUserReport(exportTargetUsers, { role: roleFilter, status: statusFilter, search })
        }
        primaryAction={{
          label: pt('portal.users.new', 'Add New User'),
          onClick: () => {
            setActiveUser(null);
            setViewMode('create');
          },
        }}
      />

      <KpiGrid items={kpiCards} />

      <FilterBar
        open={showSearchBar}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={pt('portal.users.search', 'Search by User ID, name, department, email or phone...')}
        onClear={() => {
          setSearch('');
          setRoleFilter('All');
          setStatusFilter('All');
          setSelectedIds([]);
        }}
        hasActiveFilters={Boolean(search || roleFilter !== 'All' || statusFilter !== 'All')}
      >
        <FilterSelect
          label={pt('portal.users.filter.role', 'Role')}
          value={roleFilter}
          onChange={setRoleFilter}
          allLabel={tx('All Roles')}
          options={[
            { value: 'ADMIN', label: 'ADMIN' },
            { value: 'DIRECTOR', label: 'DIRECTOR' },
            { value: 'STAFF', label: 'STAFF' },
            { value: 'CUSTOMER', label: 'CUSTOMER' },
          ]}
        />
        <FilterSelect
          label={pt('portal.common.status', 'Status')}
          value={statusFilter}
          onChange={setStatusFilter}
          allLabel={tx('All Statuses')}
          options={[
            { value: 'Active', label: tx('Active') },
            { value: 'Suspended', label: tx('Suspended') },
            { value: 'Inactive', label: tx('Inactive') },
          ]}
        />
      </FilterBar>

      <BulkActionBar count={selectedIds.length} onClear={() => setSelectedIds([])} />

      <DataTable<User>
        columns={columns}
        rows={paginatedUsers}
        rowKey={(u) => u.id}
        selectable
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyTitle="No matching users found"
        actions={(u) => (
          <RowActions
            onView={() => {
              setActiveUser(u);
              setViewMode('view');
            }}
            onEdit={() => {
              setActiveUser(u);
              setViewMode('edit');
            }}
            onApprove={u.status !== 'Active' ? () => handleToggleStatus(u) : undefined}
            onDelete={u.status === 'Active' ? () => handleToggleStatus(u) : undefined}
          />
        )}
        footer={
          <Pagination
            currentPage={safePage}
            totalItems={filteredUsers.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        }
      />

      <ConfirmModal
        isOpen={confirmDialog.isOpen}
        type={confirmDialog.type}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={async () => {
          await confirmDialog.action();
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        }}
        title={confirmDialog.title}
        message={confirmDialog.message}
      />
    </PageShell>
  );
};
