import { useState } from 'react';
import type { User } from 'firebase/auth';
import type { NavTab } from '../types/cadence';
import { EDITORIAL_AVATAR_URL } from '../lib/ui-helpers';

interface EditorialNavbarProps {
  activeTab: NavTab;
  isDossierOpen: boolean;
  onSelectTab: (tab: NavTab) => void;
  totalAppsCount: number;
  employersCount: number;
  candidateName: string;
  user: User | null;
  onAddOpportunity: () => void;
}

export function EditorialNavbar({
  activeTab,
  isDossierOpen,
  onSelectTab,
  totalAppsCount,
  employersCount,
  candidateName,
  user,
  onAddOpportunity,
}: EditorialNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'applications', label: `Applications (${totalAppsCount})` },
    { id: 'kanban', label: 'Kanban' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'employers', label: `Employers (${employersCount})` },
    { id: 'resumes', label: 'Resumes' },
    { id: 'ai-prep', label: 'AI Prep' },
  ];

  const displayName = user?.displayName || candidateName || 'Candidate';
  const parts = displayName.trim().split(/\s+/);
  const shortName =
    parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
  const initials = parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const avatarSrc = user?.photoURL || EDITORIAL_AVATAR_URL;

  return (
    <header className="bg-ed-surface/95 dark:bg-ed-dark-surface/95 backdrop-blur-md border-b border-ed-border dark:border-ed-dark-border px-5 lg:px-8 py-3.5 sticky top-0 z-30">
      <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-4">
        {/* Left: Brand + Nav Links */}
        <div className="flex items-center gap-6 lg:gap-8 min-w-0">
          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              setMobileOpen(false);
            }}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-ed-forest text-ed-on-forest flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                eco
              </span>
            </div>
            <span className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink tracking-tight whitespace-nowrap">
              Cadence
            </span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-1"
          >
            {navItems.map((item) => {
              const isActive = !isDossierOpen && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-ed-forest text-ed-on-forest font-semibold'
                      : 'text-ed-ink-muted dark:text-ed-dark-ink-muted hover:bg-ed-linen dark:hover:bg-ed-dark-linen hover:text-ed-ink dark:hover:text-ed-dark-ink font-medium'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Add Opportunity CTA + Candidate Avatar (Preferences) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onAddOpportunity}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ed-terracotta text-ed-on-forest hover:opacity-90 text-[13px] font-semibold transition-opacity whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              add
            </span>
            <span className="hidden sm:inline">Add Opportunity</span>
            <span className="sm:hidden">Add</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectTab('settings');
              setMobileOpen(false);
            }}
            aria-label="Open Preferences and Profile"
            className={`flex items-center gap-2.5 p-1 sm:pl-1.5 sm:pr-3 rounded-full border transition-colors cursor-pointer whitespace-nowrap ${
              !isDossierOpen && activeTab === 'settings'
                ? 'bg-ed-forest text-ed-on-forest border-ed-forest'
                : 'bg-ed-linen dark:bg-ed-dark-linen border-ed-border dark:border-ed-dark-border hover:border-ed-forest text-ed-ink dark:text-ed-dark-ink'
            }`}
          >
            {!avatarFailed && avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-7 h-7 rounded-full object-cover"
              />
            ) : (
              <span className="w-7 h-7 rounded-full bg-ed-forest text-ed-on-forest flex items-center justify-center font-serif text-xs font-bold">
                {initials || 'C'}
              </span>
            )}
            <span className="text-[13px] font-semibold hidden sm:inline">
              {shortName}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="xl:hidden w-9 h-9 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border flex items-center justify-center text-ed-ink dark:text-ed-dark-ink cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <span className="material-symbols-outlined text-[19px]">
              {mobileOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Responsive Tablet / Mobile Navigation Bar */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="xl:hidden max-w-[1360px] mx-auto pt-3 mt-3 border-t border-ed-border dark:border-ed-dark-border flex flex-wrap gap-1.5"
        >
          {[...navItems, { id: 'settings' as NavTab, label: 'Preferences' }].map((item) => {
            const isActive = !isDossierOpen && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`px-3.5 py-1.5 rounded-full text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-ed-forest text-ed-on-forest font-semibold'
                    : 'bg-ed-linen dark:bg-ed-dark-linen text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-ink font-medium'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
