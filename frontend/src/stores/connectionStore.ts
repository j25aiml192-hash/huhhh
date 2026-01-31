/**
 * Connection Store
 *
 * Manages backend connectivity state and offline detection.
 */

import { create } from 'zustand';

export type ConnectionStatus =
    | 'connected'
    | 'disconnected'
    | 'connecting'
    | 'reconnecting'
    | 'error';

export type BackendHealth = 'ready' | 'loading' | 'unavailable' | 'unknown';

interface ConnectionState {
    // WebSocket connection
    wsStatus: ConnectionStatus;
    wsReconnectAttempts: number;

    // Backend API
    backendHealth: BackendHealth;
    lastHealthCheck: string | null;

    // Network
    isOnline: boolean;
    isOfflineMode: boolean;

    // Actions
    setWsStatus: (status: ConnectionStatus) => void;
    setWsReconnectAttempts: (attempts: number) => void;
    setBackendHealth: (health: BackendHealth) => void;
    setIsOnline: (online: boolean) => void;
    setOfflineMode: (offline: boolean) => void;

    // Computed
    canUseLiveFeatures: () => boolean;
    getStatusMessage: () => string;
}

export const useConnectionStore = create<ConnectionState>()((set, get) => ({
    wsStatus: 'disconnected',
    wsReconnectAttempts: 0,
    backendHealth: 'unknown',
    lastHealthCheck: null,
    isOnline: navigator.onLine,
    isOfflineMode: false,

    setWsStatus: (status) => set({ wsStatus: status }),
    setWsReconnectAttempts: (attempts) => set({ wsReconnectAttempts: attempts }),
    setBackendHealth: (health) =>
        set({ backendHealth: health, lastHealthCheck: new Date().toISOString() }),
    setIsOnline: (online) => set({ isOnline: online }),
    setOfflineMode: (offline) => set({ isOfflineMode: offline }),

    canUseLiveFeatures: () => {
        const { backendHealth, isOnline, isOfflineMode } = get();
        return !isOfflineMode && isOnline && backendHealth === 'ready';
    },

    getStatusMessage: () => {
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

// Network status listeners
if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
        useConnectionStore.getState().setIsOnline(true);
    });

    window.addEventListener('offline', () => {
        useConnectionStore.getState().setIsOnline(false);
    });
}
