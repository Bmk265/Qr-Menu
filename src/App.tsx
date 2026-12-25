import React, { useEffect } from 'react';
import { WifiOff } from 'lucide-react';
import { AppStoreProvider, useAppStore } from './store/useAppStore';
import { TopUtilityBar } from './components/TopUtilityBar';
import { GuestQrMenuView } from './components/guest/GuestQrMenuView';
import { OnlineStoreView } from './components/store/OnlineStoreView';
import { ManagerPanelView } from './components/panel/ManagerPanelView';
import { KitchenDisplayView } from './components/kds/KitchenDisplayView';
import { CounterQueueView } from './components/counter/CounterQueueView';
import { DeliveryRiderView } from './components/rider/DeliveryRiderView';
import { ToastStack } from './components/shared/ToastStack';
import { StaffAuthGate } from './components/shared/StaffAuthGate';

const AppShell: React.FC = () => {
  const { state, setActiveView, setGuestTarget, toggleOfflineMode, pendingSyncCount } = useAppStore();

  // Optional QR deep-link support (?table=T4 or ?room=202)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table');
    const roomParam = params.get('room');
    if (tableParam) {
      const found = state.tables.find((t) => t.label.toLowerCase() === tableParam.toLowerCase());
      if (found) {
        setGuestTarget('table', found.id);
        setActiveView('guest');
      }
    } else if (roomParam) {
      const found = state.rooms.find((r) => r.number === roomParam);
      if (found) {
        setGuestTarget('room', found.id);
        setActiveView('guest');
      }
    }
    // Run only once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const renderView = () => {
    switch (state.activeView) {
      case 'guest':
        return <GuestQrMenuView />;
      case 'store':
        return <OnlineStoreView />;
      case 'panel':
        return (
          <StaffAuthGate>
            <ManagerPanelView />
          </StaffAuthGate>
        );
      case 'kds':
        return (
          <StaffAuthGate>
            <KitchenDisplayView />
          </StaffAuthGate>
        );
      case 'counter':
        return (
          <StaffAuthGate>
            <CounterQueueView />
          </StaffAuthGate>
        );
      case 'rider':
        return (
          <StaffAuthGate>
            <DeliveryRiderView />
          </StaffAuthGate>
        );
      default:
        return (
          <StaffAuthGate>
            <ManagerPanelView />
          </StaffAuthGate>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4]">
      <TopUtilityBar />

      {state.offlineMode && (
        <div className="bg-amber-600 text-white px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 print-hide">
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              Offline mode active — new orders are queued locally
              {pendingSyncCount > 0 ? ` (${pendingSyncCount} pending sync)` : ''}.
            </span>
          </div>
          <button
            type="button"
            onClick={toggleOfflineMode}
            className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-amber-800 hover:bg-amber-50"
          >
            Reconnect &amp; Sync
          </button>
        </div>
      )}

      <div className="flex-1">{renderView()}</div>
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <AppStoreProvider>
      <AppShell />
    </AppStoreProvider>
  );
}
