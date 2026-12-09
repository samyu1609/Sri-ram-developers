import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PortalShell } from './PortalShell';

/** Shared responsive frame; navigation and page access are supplied by the signed-in role. */
export const PortalLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <PortalShell
      currentPath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onBack={() => navigate(-1)}
    >
      <Outlet />
    </PortalShell>
  );
};

export default PortalLayout;
