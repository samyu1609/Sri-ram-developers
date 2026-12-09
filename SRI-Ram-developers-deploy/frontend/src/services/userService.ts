import { User, UserRole } from '../types';
import { authApi } from './api';
import { removeLocalCredential, saveLocalCredential } from './authService';
import { readStoredList, writeStoredList } from '../utils/cleanStorage';
import { primaryRoleOf } from '../utils/portalRoles';
import { getAccessToken } from '../services/session';

const STORAGE_KEY = 'src_admin_users';

export type CreateUserInput = Omit<User, 'id' | 'createdDate' | 'lastLogin'> & {
  password?: string;
};

export type UpdateUserInput = Partial<User> & {
  password?: string;
};

const toFrontendUser = (u: any): User => ({
  id: String(u.id),
  name: u.full_name || u.name || u.email,
  username: u.username || (u.email ? String(u.email).split('@')[0] : undefined),
  empCode: u.emp_code || undefined,
  email: u.email,
  phone: u.phone || '',
  role: (Array.isArray(u.roles) ? primaryRoleOf(u.roles) : u.role) || 'UNASSIGNED',
  status: u.is_active === false ? 'Inactive' : 'Active',
  department: u.department || undefined,
  branchAccess: u.branch_access || 'Head Office',
  createdDate: u.created_at || new Date().toISOString(),
  lastLogin: u.last_login || 'Never',
});

export const userService = {
  getAllUsers: async (): Promise<User[]> => {
    const localUsers = readStoredList<User>(STORAGE_KEY);
    if (!getAccessToken()) {
      return localUsers;
    }
    try {
      const res = await authApi.listUsers({ limit: 100 });
      const remote = Array.isArray(res?.data) ? res.data.map(toFrontendUser) : [];
      const seenEmails = new Set(remote.map((u) => u.email.toLowerCase()));
      const merged = [
        ...remote,
        ...localUsers.filter((lu) => !seenEmails.has(lu.email.toLowerCase())),
      ];
      return merged;
    } catch {
      return localUsers;
    }
  },

  getUserById: async (id: string): Promise<User | null> => {
    const users = await userService.getAllUsers();
    return users.find((u) => u.id === id) || null;
  },

  createUser: async (input: CreateUserInput): Promise<User> => {
    const users = readStoredList<User>(STORAGE_KEY);
    const { password, ...userFields } = input;
    const cleanEmail = userFields.email.trim().toLowerCase();
    const cleanUsername = (userFields.username || cleanEmail.split('@')[0] || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');

    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error(`An account with email "${userFields.email}" already exists.`);
    }
    if (
      cleanUsername &&
      users.some((u) => (u.username || '').toLowerCase() === cleanUsername)
    ) {
      throw new Error(`Username "@${cleanUsername}" is already in use.`);
    }

    const prefix = String(userFields.role).toUpperCase().slice(0, 3);
    const seq = String(users.length + 1).padStart(3, '0');
    const newUser: User = {
      ...userFields,
      id: `USR-${prefix}-${seq}`,
      empCode: userFields.empCode?.trim() || `EMP-${seq}`,
      username: cleanUsername || undefined,
      email: userFields.email.trim(),
      branchAccess: userFields.branchAccess || 'Head Office',
      createdDate: new Date().toISOString(),
      lastLogin: 'Never',
    };

    writeStoredList(STORAGE_KEY, [newUser, ...users]);

    if (password && password.trim()) {
      saveLocalCredential(newUser.email, password.trim(), newUser.id, cleanUsername);
      try {
        await authApi.register({
          email: newUser.email,
          password: password.trim(),
          full_name: newUser.name,
          phone: newUser.phone,
        });
      } catch {
        // Offline / local credential persisted cleanly above
      }
    }

    return newUser;
  },

  updateUser: async (id: string, input: UpdateUserInput): Promise<User> => {
    const users = readStoredList<User>(STORAGE_KEY);
    const { password, ...updates } = input;
    const cleanUsername =
      updates.username !== undefined
        ? updates.username.trim().toLowerCase().replace(/^@/, '')
        : undefined;

    const index = users.findIndex((u) => u.id === id);
    let updatedUser: User;
    if (index === -1) {
      const all = await userService.getAllUsers();
      const target = all.find((u) => u.id === id);
      if (!target) throw new Error('User not found');
      updatedUser = {
        ...target,
        ...updates,
        ...(cleanUsername !== undefined ? { username: cleanUsername } : {}),
      };
      writeStoredList(STORAGE_KEY, [updatedUser, ...users]);
    } else {
      updatedUser = {
        ...users[index],
        ...updates,
        ...(cleanUsername !== undefined ? { username: cleanUsername } : {}),
      };
      users[index] = updatedUser;
      writeStoredList(STORAGE_KEY, users);
    }

    if (password && password.trim()) {
      saveLocalCredential(
        updatedUser.email,
        password.trim(),
        updatedUser.id,
        updatedUser.username
      );
    }
    return updatedUser;
  },

  deleteUser: async (id: string): Promise<void> => {
    const users = readStoredList<User>(STORAGE_KEY);
    writeStoredList(STORAGE_KEY, users.filter((u) => u.id !== id));
    removeLocalCredential(id);
  },

  toggleStatus: async (id: string): Promise<User> => {
    const users = await userService.getAllUsers();
    const target = users.find((u) => u.id === id);
    if (!target) throw new Error('User not found');
    const nextStatus = target.status === 'Active' ? 'Suspended' : 'Active';
    return userService.updateUser(id, { status: nextStatus });
  },

  toggleUserStatus: async (id: string): Promise<User> => {
    return userService.toggleStatus(id);
  },

  resetPassword: async (id: string, newPassword: string): Promise<boolean> => {
    if (!newPassword || newPassword.trim().length < 4) {
      throw new Error('Password must be at least 4 characters long.');
    }
    const target = await userService.getUserById(id);
    if (!target) throw new Error('User not found.');
    saveLocalCredential(target.email, newPassword.trim(), target.id, target.username);
    return true;
  },

  assignRole: async (id: string, role: UserRole): Promise<User> => {
    if (getAccessToken()) {
      const backendRole =
        role === 'ADMIN'
          ? 'admin'
          : role === 'DIRECTOR'
            ? 'manager'
            : role === 'STAFF'
              ? 'staff'
              : 'customer';
      try {
        await authApi.updateUserRole(id, backendRole);
      } catch {
        // fallback cleanly to local record update if ID isn't backend UUID
      }
    }
    return userService.updateUser(id, { role });
  },
};
