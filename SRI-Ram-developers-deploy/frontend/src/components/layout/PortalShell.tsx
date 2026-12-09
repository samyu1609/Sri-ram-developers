import React, { useEffect, useRef, useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { GlobalSearchModal } from './GlobalSearchModal';
import { useLanguage } from '@/context/LanguageContext';

interface PortalShellProps {
  children: React.ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  onBack: () => void;
}

const COLLAPSE_KEY = 'sriram.portal.sidebarCollapsed';

const readCollapsed = (): boolean => {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Fixed-viewport portal shell: sidebar + (header + ONE scrolling content area).
 * The window never scrolls; only <main> does. Shared by AdminPortalLayout (router outlet)
 * and AdminLayout (children) so the two can never drift apart.
 */
export const PortalShell: React.FC<PortalShellProps> = ({ children, currentPath, onNavigate, onBack }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readCollapsed);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const { language } = useLanguage();

  // Keep <html lang> in sync so the Tamil/Hindi typography rules (no uppercase / tracking) apply.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // New page => back to the top of the scroll area; close the mobile drawer.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    setMobileSidebarOpen(false);
  }, [currentPath]);

  // ESC closes the mobile drawer.
  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileSidebarOpen]);

  const toggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        /* storage unavailable: ignore */
      }
      return next;
    });
  };

  return (
    <div className="app-shell h-dvh w-full flex overflow-hidden bg-page text-slate-950 font-sans">
      <Sidebar
        currentPath={currentPath}
        onNavigate={onNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 h-full flex flex-col">
        <Header
          currentPath={currentPath}
          onOpenSearch={() => setIsSearchOpen(true)}
          onToggleSidebar={() => setMobileSidebarOpen(true)}
          onNavigate={onNavigate}
          onBack={onBack}
        />

        <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <div className="p-4 sm:p-6 max-w-[1600px] w-full mx-auto animate-fade-in">{children}</div>
        </main>
      </div>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={(mod) => onNavigate(`/${currentPath.split('/')[1]}/${mod}`)}
      />
    </div>
  );
};
