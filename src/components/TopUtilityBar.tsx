import React from 'react';
import {
  QrCode,
  Globe,
  LayoutDashboard,
  ChefHat,
  Tv,
  Bike,
  Wifi,
  WifiOff,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AppView } from '../store/types';

const VIEWS: { id: AppView; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'guest', label: 'Guest QR Menu', shortLabel: 'QR Menu', icon: QrCode },
  { id: 'store', label: 'Online Store', shortLabel: 'Store', icon: Globe },
  { id: 'panel', label: 'Manager Panel', shortLabel: 'Manager', icon: LayoutDashboard },
  { id: 'kds', label: 'Kitchen (KOT)', shortLabel: 'KOT', icon: ChefHat },
  { id: 'counter', label: 'Counter Queue', shortLabel: 'Queue', icon: Tv },
  { id: 'rider', label: 'Rider App', shortLabel: 'Rider', icon: Bike },
];

export const TopUtilityBar: React.FC = () => {
  const {
    state,
    firestore,
    authState,
    setActiveView,
    toggleOfflineMode,
    signOutStaff,
    exitDemoMode,
    pendingSyncCount,
  } = useAppStore();

  return (
    <header className="sticky top-0 z-30 h-[52px] border-b border-zinc-200 bg-white/95 backdrop-blur-md px-3 sm:px-4 print-hide">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3">
        {/* Brand */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <span className="font-display text-sm font-bold tracking-tight text-[#0F3D2E] whitespace-nowrap">
            {state.settings.businessName}
          </span>
        </div>

        {/* Role Switcher Rail */}
        <nav
          aria-label="Workspace view switcher"
          className="flex flex-1 items-center justify-start sm:justify-center gap-1 overflow-x-auto no-scrollbar"
        >
          {VIEWS.map((view) => {
            const Icon = view.icon;
            const active = state.activeView === view.id;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => setActiveView(view.id)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-[#0F3D2E] text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline">{view.label}</span>
                <span className="xl:hidden">{view.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Auth + Online / Offline Sync */}
        <div className="flex items-center gap-1.5 shrink-0">
          {firestore.enabled && !firestore.demoMode && authState.isStaffSignedIn && (
            <button
              type="button"
              onClick={() => {
                void signOutStaff();
              }}
              title={authState.email ? `Sign out (${authState.email})` : 'Sign out'}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 transition whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5 text-zinc-500" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          )}
          {firestore.enabled && firestore.demoMode && (
            <button
              type="button"
              onClick={exitDemoMode}
              title="Reconnect to live Firebase Firestore"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition whitespace-nowrap"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Live Sign-In</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleOfflineMode}
            title={state.offlineMode ? 'Click to go back online and sync queued orders' : 'Click to simulate offline mode'}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition whitespace-nowrap ${
              state.offlineMode
                ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-zinc-200 bg-zinc-50 text-emerald-800 hover:bg-zinc-100'
            }`}
          >
            {state.offlineMode ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-700" />
                <span className="hidden sm:inline">Offline</span>
                {pendingSyncCount > 0 && (
                  <span className="font-mono">({pendingSyncCount})</span>
                )}
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-700" />
                <span className="hidden sm:inline">Online</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
