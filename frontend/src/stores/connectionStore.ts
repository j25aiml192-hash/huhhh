import { create } from 'zustand';

export type ConnectionStatus =
    | 'connected'
    | 'disconnected'
    | 'connecting'
    | 'reconnecting'
    | 'error';

export type BackendHealth = 'ready' | 'loading' | 'unavailable' | 'unknown';

interface ConnectionState {
    wsStatus: ConnectionStatus;
    wsReconnectAttempts: number;
    backendHealth: BackendHealth;
    lastHealthCheck: string | null;
    isOnline: boolean;
    isOfflineMode: boolean;
    setWsStatus: (status: ConnectionStatus) => void;
    setWsReconnectAttempts: (attempts: number) => void;
    setBackendHealth: (health: BackendHealth) => void;
    setIsOnline: (online: boolean) => void;
    setOfflineMode: (offline: boolean) => void;
    canUseLiveFeatures: () => boolean;
    getStatusMessage: () => string;
}

export const useConnectionStore = create<ConnectionState>()((set, get) => ({
    wsStatus: 'disconnected',
    wsReconnectAttempts: 0,
    backendHealth: 'unknown',
    lastHealthCheck: null,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isOfflineMode: false,

    setWsStatus: (status: ConnectionStatus): void => set({ wsStatus: status }),
    setWsReconnectAttempts: (attempts: number): void => set({ wsReconnectAttempts: attempts }),
    setBackendHealth: (health: BackendHealth): void =>
        set({ backendHealth: health, lastHealthCheck: new Date().toISOString() }),
    setIsOnline: (online: boolean): void => set({ isOnline: online }),
    setOfflineMode: (offline: boolean): void => set({ isOfflineMode: offline }),

    canUseLiveFeatures: (): boolean => {
        const { backendHealth, isOnline, isOfflineMode } = get();
        return !isOfflineMode && isOnline && backendHealth === 'ready';
    },

    getStatusMessage: (): string => {
        const { wsStatus, backendHealth, isOnline, isOfflineMode } = get();
        if (!isOnline) return 'No network connection';
        if (isOfflineMode) return 'Offline mode (history only)';
        if (backendHealth === 'unavailable') return 'Backend not available';
        if (backendHealth === 'loading') return 'Backend loading models...';
        if (wsStatus === 'connecting') return 'Connecting...';
        if (wsStatus === 'reconnecting') return 'Reconnecting...';
        if (wsStatus === 'error') return 'Connection error';
        if (wsStatus === 'connected') return 'Connected';
        return 'Ready';
    },
}));
