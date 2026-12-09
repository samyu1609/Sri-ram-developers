import React from 'react';
import { PortalShell } from './PortalShell';

interface AdminLayoutProps {
  children: React.ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  onBack: () => void;
}

/** Prop-driven variant of the portal shell (kept for existing callers). Same shell as AdminPortalLayout. */
export const AdminLayout: React.FC<AdminLayoutProps> = ({ children, currentPath, onNavigate, onBack }) => (
  <PortalShell currentPath={currentPath} onNavigate={onNavigate} onBack={onBack}>
    {children}
  </PortalShell>
);
