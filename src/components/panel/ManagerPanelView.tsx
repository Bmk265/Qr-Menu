import React from 'react';
import {
  ClipboardList,
  LayoutGrid,
  ReceiptText,
  UtensilsCrossed,
  Boxes,
  BedDouble,
  Users,
  BarChart3,
  Settings,
  Lock,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { PanelTab } from '../../store/types';
import { PinLockOverlay } from './PinLockOverlay';
import { LiveOrdersTab } from './LiveOrdersTab';
import { FloorViewTab } from './FloorViewTab';
import { BillingTab } from './BillingTab';
import { MenuEditorTab } from './MenuEditorTab';
import { InventoryTab } from './InventoryTab';
import { RoomsTab } from './RoomsTab';
import { StaffTab } from './StaffTab';
import { ReportsTab } from './ReportsTab';
import { SettingsTab } from './SettingsTab';

const NAV_ITEMS: { id: PanelTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'orders', label: 'Live Orders', icon: ClipboardList },
  { id: 'floor', label: 'Floor View', icon: LayoutGrid },
  { id: 'billing', label: 'Billing', icon: ReceiptText },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'rooms', label: 'Rooms', icon: BedDouble },
  { id: 'staff', label: 'Staff', icon: Users },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const ManagerPanelView: React.FC = () => {
  const {
    state,
    setActivePanelTab,
    currentStaff,
    lockPanel,
    unresolvedRequestsCount,
    lowStockCount,
  } = useAppStore();

  if (state.pinLocked) {
    return <PinLockOverlay />;
  }

  const activeOrdersCount = state.orders.filter(
    (o) => o.status !== 'paid' && o.status !== 'cancelled'
  ).length;

  const renderContent = () => {
    switch (state.activePanelTab) {
      case 'orders':
        return <LiveOrdersTab />;
      case 'floor':
        return <FloorViewTab />;
      case 'billing':
        return <BillingTab />;
      case 'menu':
        return <MenuEditorTab />;
      case 'inventory':
        return <InventoryTab />;
      case 'rooms':
        return <RoomsTab />;
      case 'staff':
        return <StaffTab />;
      case 'reports':
        return <ReportsTab />;
      case 'settings':
        return <SettingsTab />;
      default:
        return <LiveOrdersTab />;
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-52px)] bg-[#F8F7F4]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-zinc-200 bg-white">
        <div className="p-4 border-b border-zinc-100">
          <div className="font-display text-sm font-bold text-zinc-900 truncate">
            {state.settings.businessName}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
            {currentStaff?.name || 'Owner'} · {currentStaff?.role || 'Owner'}
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = state.activePanelTab === item.id;
            const badge =
              item.id === 'orders'
                ? activeOrdersCount + unresolvedRequestsCount
                : item.id === 'inventory'
                  ? lowStockCount
                  : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePanelTab(item.id)}
                className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0F3D2E] text-white'
                    : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badge > 0 && (
                  <span
                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                      active ? 'bg-white/20 text-white' : item.id === 'inventory' ? 'bg-amber-100 text-amber-800' : 'bg-orange-100 text-orange-800'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-zinc-100">
          <button
            type="button"
            onClick={lockPanel}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-bold text-zinc-700 hover:bg-zinc-100 transition"
          >
            <Lock className="h-3.5 w-3.5" />
            Lock with PIN
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Tablet / Mobile Horizontal Tab Rail */}
        <div className="lg:hidden border-b border-zinc-200 bg-white px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = state.activePanelTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePanelTab(item.id)}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                  active ? 'bg-[#0F3D2E] text-white' : 'text-zinc-700 bg-zinc-50 border border-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};
