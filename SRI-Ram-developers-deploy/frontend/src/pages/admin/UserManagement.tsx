import React, { useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Table, Column } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { UserPlus, Shield, CheckCircle2, Edit } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/services/api';

export const UserManagement: React.FC = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [roleToAssign, setRoleToAssign] = useState('staff');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [newUserForm, setNewUserForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
  });

  const { data: userRes, isLoading } = useQuery({
    queryKey: ['adminUserList'],
    queryFn: () => authApi.listUsers(),
  });

  const registerMutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: () => {
      setSuccessMsg('User registered successfully in PostgreSQL!');
      queryClient.invalidateQueries({ queryKey: ['adminUserList'] });
      setModalOpen(false);
      setNewUserForm({ full_name: '', email: '', phone: '', password: '' });
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, roleName }: { userId: string; roleName: string }) =>
      authApi.updateUserRole(userId, roleName),
    onSuccess: () => {
      setSuccessMsg('Role assigned successfully!');
      queryClient.invalidateQueries({ queryKey: ['adminUserList'] });
      setSelectedUser(null);
    },
  });

  const users = userRes?.data || [];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    registerMutation.mutate(newUserForm);
  };

  const handleRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    roleMutation.mutate({
      userId: selectedUser.id,
      roleName: roleToAssign,
    });
  };

  const columns: Column<any>[] = [
    {
      key: 'full_name',
      header: 'User Identity',
      render: (u) => (
        <div>
          <div className="font-bold text-midnight">{u.full_name}</div>
          <div className="text-[11px] text-navy-500">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Contact',
      render: (u) => <span className="font-mono text-xs text-midnight">{u.phone || 'N/A'}</span>,
    },
    {
      key: 'roles',
      header: 'Assigned Roles',
      render: (u) => (
        <div className="flex flex-wrap gap-1">
          {u.roles?.map((r: any) => (
            <span
              key={r.name}
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                r.name === 'admin'
                  ? 'bg-rose-100 text-rose-800'
                  : r.name === 'staff'
                  ? 'bg-emerald-100 text-emerald-800'
                  : r.name === 'member'
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                  : 'bg-navy-100 text-navy-800'
              }`}
            >
              {r.name}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (u) => (
        u.is_active ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" /> Active
          </span>
        ) : (
          <span className="text-xs text-red-600 font-semibold">Disabled</span>
        )
      ),
    },
    {
      key: 'created_at',
      header: 'Registered On',
      render: (u) => (
        <span className="text-xs text-navy-600">
          {new Date(u.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Permissions',
      render: (u) => (
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Shield className="w-3.5 h-3.5" />}
          onClick={() => {
            setSelectedUser(u);
            setRoleToAssign(u.roles?.[0]?.name || 'staff');
          }}
        >
          Modify Role
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        title="User & Access Directory"
        subtitle="Manage system roles, permissions, and credential access for administrators, staff, and registered members."
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Users' }]}
        actions={
          <Button variant="gold" size="sm" leftIcon={<UserPlus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
            Add New User
          </Button>
        }
      />

      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      <Table
        columns={columns}
        data={users}
        keyExtractor={(u) => u.id}
        isLoading={isLoading}
        emptyMessage="No users found in PostgreSQL database."
      />

      {/* Add User Modal */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Register New User Account"
        >
          <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs sm:text-sm">
            <Input
              label="Full Name"
              placeholder="e.g. R. Subramanian"
              value={newUserForm.full_name}
              onChange={(e) => setNewUserForm({ ...newUserForm, full_name: e.target.value })}
              required
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="name@sriramcity.com"
              value={newUserForm.email}
              onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
              required
            />
            <Input
              label="Mobile Number"
              placeholder="10-digit number"
              value={newUserForm.phone}
              onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
              required
            />
            <Input
              label="Initial Password"
              type="password"
              placeholder="Strong password (min 8 chars)"
              value={newUserForm.password}
              onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
              required
            />

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" isLoading={registerMutation.isPending}>
                Create User
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modify Role Modal */}
      {selectedUser && (
        <Modal
          isOpen={!!selectedUser}
          onClose={() => setSelectedUser(null)}
          title={`Assign Role to: ${selectedUser.full_name}`}
        >
          <form onSubmit={handleRoleSubmit} className="space-y-4 text-xs sm:text-sm">
            <p className="text-navy-600 text-xs">
              Select system role for user <strong>{selectedUser.email}</strong>.
            </p>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-navy-800">
                System Role Assignment
              </label>
              <select
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy-200 text-xs font-medium text-midnight bg-white"
                value={roleToAssign}
                onChange={(e) => setRoleToAssign(e.target.value)}
              >
                <option value="super_admin">super_admin (Full Access)</option>
                <option value="admin">admin (Administrator Backoffice)</option>
                <option value="manager">manager (Staff & Lead Manager)</option>
                <option value="staff">staff (Operations & Enquiries)</option>
                <option value="member">member (Registered Investor)</option>
                <option value="customer">customer (Default Self-Registered)</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => setSelectedUser(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" isLoading={roleMutation.isPending}>
                Save Role
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
