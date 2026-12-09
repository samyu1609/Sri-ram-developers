import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit2,
  KeyRound,
  Layers,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { auditService } from '../../services/auditService';
import { ROLE_PERMISSIONS } from '../../services/permissionService';
import { AVAILABLE_MODULES, roleService } from '../../services/roleService';
import { RoleDefinition, SystemPermission } from '../../types';
import { usePt } from '@/components/portal/i18n';

export const RolesPermissionsPage: React.FC = () => {
  const { tx } = usePt();
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModuleSlug, setSelectedModuleSlug] = useState<string | null>(null);

  // Create / Edit Role Modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [rolePortal, setRolePortal] = useState<'ADMIN' | 'DIRECTOR' | 'STAFF' | 'CUSTOMER'>('STAFF');

  // Permissions Modal
  const [permModalRole, setPermModalRole] = useState<RoleDefinition | null>(null);
  const [draftModules, setDraftModules] = useState<string[]>([]);
  const [draftPermissions, setDraftPermissions] = useState<SystemPermission[]>([]);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<RoleDefinition | null>(null);

  const toast = useToast();

  const loadRoles = async () => {
    setLoading(true);
    const data = await roleService.getAllRoles();
    setRoles(data);
    setLoading(false);
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const filteredRoles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roles.filter((r) => {
      const matchesText =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.portalRole.toLowerCase().includes(q);
      const matchesMod = !selectedModuleSlug || r.modules.includes(selectedModuleSlug);
      return matchesText && matchesMod;
    });
  }, [roles, searchQuery, selectedModuleSlug]);

  const openCreateModal = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDescription('');
    setRolePortal('STAFF');
    setRoleModalOpen(true);
  };

  const openEditModal = (r: RoleDefinition) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRoleDescription(r.description);
    setRolePortal(r.portalRole);
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingRole) {
        await roleService.updateRole(editingRole.id, {
          name: roleName.trim(),
          description: roleDescription.trim(),
          portalRole: rolePortal,
        });
        await auditService.logAction(
          'UPDATE',
          'Roles',
          `Updated role "${roleName.trim()}"`,
          'Success',
          'Role & Permission'
        );
        toast.success(`Role "${roleName.trim()}" updated`);
      } else {
        await roleService.createRole({
          name: roleName.trim(),
          description: roleDescription.trim(),
          portalRole: rolePortal,
          permissions: [...(ROLE_PERMISSIONS[rolePortal] || [])],
        });
        await auditService.logAction(
          'CREATE',
          'Roles',
          `Created new role "${roleName.trim()}" (${rolePortal})`,
          'Success',
          'Role & Permission'
        );
        toast.success(`Role "${roleName.trim()}" created`);
      }
      setRoleModalOpen(false);
      await loadRoles();
    } catch (err: any) {
      toast.error(err?.message || tx('Failed to save role'));
    }
  };

  const openPermissionsModal = (r: RoleDefinition) => {
    setPermModalRole(r);
    setDraftModules([...r.modules]);
    setDraftPermissions([...r.permissions]);
  };

  const toggleModule = (slug: string, perms: SystemPermission[]) => {
    const enabled = draftModules.includes(slug);
    if (enabled) {
      setDraftModules((prev) => prev.filter((m) => m !== slug));
    } else {
      setDraftModules((prev) => [...prev, slug]);
      setDraftPermissions((prev) => Array.from(new Set([...prev, ...perms])));
    }
  };

  const togglePermission = (perm: SystemPermission) => {
    setDraftPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSavePermissions = async () => {
    if (!permModalRole) return;
    await roleService.updateRole(permModalRole.id, {
      modules: draftModules,
      permissions: draftPermissions,
    });
    await auditService.logAction(
      'UPDATE',
      'Roles',
      `Updated ${draftModules.length} module(s) & ${draftPermissions.length} permission(s) for role "${permModalRole.name}"`,
      'Success',
      'Role & Permission'
    );
    toast.success(`Permissions updated for "${permModalRole.name}"`);
    setPermModalRole(null);
    await loadRoles();
  };

  const allPermissions = useMemo(
    () =>
      Array.from(
        new Set(AVAILABLE_MODULES.flatMap((m) => m.permissions))
      ) as SystemPermission[],
    []
  );

  return (
    <div className="space-y-6 page-transition">
      {/* Top Banner matching Reference Image 2 */}
      <div className="rounded-2xl bg-gradient-to-r from-[#022c22] via-[#064e3b] to-[#047857] border-b-[3px] border-[#10b981] px-5 py-4 sm:px-6 sm:py-5 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0 shadow-xs">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
              {tx('Role & Permission Management')}
            </h1>
            <p className="text-xs text-emerald-100/85 mt-0.5">
              {tx('Configure system roles and fine-grained module access controls.')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
              searchOpen
                ? 'bg-white text-[#065f46] border-white shadow-sm'
                : 'bg-white/15 hover:bg-white/25 text-white border-white/30'
            }`}
            title={tx('Search Roles')}
            aria-label={tx('Search Roles')}
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-[#065f46] text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{tx('New Role')}</span>
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tx('Search roles by name, description, or portal scope...')}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#065f46]"
            />
          </div>
          {selectedModuleSlug && (
            <button
              type="button"
              onClick={() => setSelectedModuleSlug(null)}
              className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#065f46] cursor-pointer"
            >
              {tx('Clear Module Filter ({module})', { module: selectedModuleSlug })}
            </button>
          )}
        </div>
      )}

      {/* Role Table matching Reference Image 2 */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-[#022c22] to-[#065f46] text-white uppercase text-[11px] font-extrabold tracking-wider">
                <th className="py-3.5 px-5">{tx('Role Name')}</th>
                <th className="py-3.5 px-4">{tx('Description')}</th>
                <th className="py-3.5 px-4 text-center">{tx('System Role')}</th>
                <th className="py-3.5 px-5 text-center">{tx('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-slate-500">
                    {tx('Loading roles directory...')}
                  </td>
                </tr>
              ) : filteredRoles.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-slate-500">
                    {tx('No matching roles found.')}
                  </td>
                </tr>
              ) : (
                filteredRoles.map((r, idx) => (
                  <tr
                    key={r.id}
                    className={
                      idx % 2 === 1
                        ? 'bg-slate-50/60 hover:bg-emerald-50/40 transition-colors'
                        : 'hover:bg-emerald-50/40 transition-colors'
                    }
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-slate-900 text-[13px]">{r.name}</div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                        {tx('Portal Access:')} {r.portalRole} · {r.modules.length} modules
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{r.description}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${
                          r.isSystemRole
                            ? 'bg-slate-100 border-slate-200 text-slate-700'
                            : 'bg-emerald-50 border-emerald-200 text-[#065f46]'
                        }`}
                      >
                        {r.isSystemRole ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPermissionsModal(r)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#065f46] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>{tx('Permissions')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          title={tx('Edit Role')}
                          className="w-8 h-8 rounded-lg border border-slate-200 hover:border-emerald-300 bg-white hover:bg-emerald-50 text-slate-600 hover:text-[#065f46] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={r.isSystemRole}
                          onClick={() => setDeleteTarget(r)}
                          title={r.isSystemRole ? 'Core system roles are protected' : 'Delete Role'}
                          className="w-8 h-8 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-rose-500 disabled:text-slate-300 disabled:hover:bg-white disabled:hover:border-slate-200 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Available Modules Section matching Reference Image 2 */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#065f46]" />
            <h2 className="text-sm font-extrabold text-slate-900">{tx('Available Modules')}</h2>
          </div>
          <span className="text-[11px] text-slate-500">
            {tx('Click any module badge to filter roles with access')}
          </span>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {AVAILABLE_MODULES.map((mod) => {
            const active = selectedModuleSlug === mod.slug;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setSelectedModuleSlug(active ? null : mod.slug)}
                className={`px-3.5 py-2 rounded-xl border text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#065f46] text-white border-[#065f46] shadow-xs'
                    : 'bg-slate-50 hover:bg-emerald-50/70 border-slate-200 text-slate-800 hover:border-emerald-300'
                }`}
              >
                <span className="font-bold">{mod.name}</span>
                <span className={`font-mono text-[11px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                  ({mod.slug})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Create / Edit Role Modal */}
      <Modal
        isOpen={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRole ? `Edit Role: ${editingRole.name}` : tx('Create New Role')}
        subtitle={tx('Define a role and map it to a portal tier')}
        size="sm"
      >
        <form onSubmit={handleSaveRole} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {tx('Role Name')} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder={tx('e.g. Accounts Manager')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#065f46]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">{tx('Description')}</label>
            <textarea
              rows={2}
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              placeholder={tx('Describe what operational modules this role manages...')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#065f46]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {tx('Base Portal Environment')}
            </label>
            <select
              disabled={Boolean(editingRole?.isSystemRole)}
              value={rolePortal}
              onChange={(e) => setRolePortal(e.target.value as RoleDefinition['portalRole'])}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#065f46] disabled:bg-slate-100"
            >
              <option value="ADMIN">{tx('ADMIN Portal (/admin)')}</option>
              <option value="DIRECTOR">{tx('DIRECTOR (read-only, Admin portal /admin)')}</option>
              <option value="STAFF">{tx('STAFF Portal (/staff)')}</option>
              <option value="CUSTOMER">{tx('MEMBER Portal (/member)')}</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setRoleModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {tx('Cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#065f46] hover:bg-[#047857] text-white text-xs font-extrabold cursor-pointer"
            >
              {editingRole ? tx('Update Role') : tx('Create Role')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Configure Role Module Permissions Modal */}
      <Modal
        isOpen={Boolean(permModalRole)}
        onClose={() => setPermModalRole(null)}
        title={`Configure Permissions — ${permModalRole?.name || ''}`}
        subtitle={tx('Enable modules and granular permissions for this role')}
        size="lg"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <span className="text-xs font-bold text-slate-700">
              {tx('{m} Modules · {p} Permissions Selected', { m: draftModules.length, p: draftPermissions.length })}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftModules(AVAILABLE_MODULES.map((m) => m.slug));
                  setDraftPermissions([...allPermissions]);
                }}
                className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#065f46] text-[11px] font-bold cursor-pointer"
              >
                {tx('Select All')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftModules([]);
                  setDraftPermissions([]);
                }}
                className="px-3 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
              >
                {tx('Clear All')}
              </button>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
              {tx('Portal Modules Access')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AVAILABLE_MODULES.map((mod) => {
                const checked = draftModules.includes(mod.slug);
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => toggleModule(mod.slug, mod.permissions)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">{mod.name}</div>
                      <div className="text-[10px] font-mono text-slate-500">({mod.slug})</div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                        checked ? 'bg-[#065f46] border-[#065f46] text-white' : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#065f46]" />
              {tx('Granular Permissions')}
            </h4>
            <div className="flex flex-wrap gap-2">
              {allPermissions.map((perm) => {
                const active = draftPermissions.includes(perm);
                return (
                  <button
                    key={perm}
                    type="button"
                    onClick={() => togglePermission(perm)}
                    className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#065f46] text-white border-[#065f46]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    {perm}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPermModalRole(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {tx('Cancel')}
            </button>
            <button
              type="button"
              onClick={handleSavePermissions}
              className="px-5 py-2 rounded-xl bg-[#065f46] hover:bg-[#047857] text-white text-xs font-extrabold cursor-pointer"
            >
              {tx('Save Permissions')}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await roleService.deleteRole(deleteTarget.id);
            await auditService.logAction(
              'DELETE',
              'Roles',
              `Deleted custom role "${deleteTarget.name}"`,
              'Success',
              'Role & Permission'
            );
            toast.success(`Role "${deleteTarget.name}" deleted`);
            setDeleteTarget(null);
            await loadRoles();
          } catch (err: any) {
            toast.error(err?.message || tx('Cannot delete role'));
          }
        }}
        title={`Delete role "${deleteTarget?.name || ''}"?`}
        message={tx('This custom role will be removed permanently. System roles cannot be deleted.')}
      />
    </div>
  );
};

export default RolesPermissionsPage;
