import { create } from 'zustand';

interface ConnectionState {
    isConnected: boolean;
    wsStatus: 'disconnected' | 'connecting' | 'connected';
    setConnected: (connected: boolean) => void;
    setWsStatus: (status: 'disconnected' | 'connecting' | 'connected') => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
    isConnected: false,
    wsStatus: 'disconnected',

    setConnected: (connected) => set({ isConnected: connected }),
    setWsStatus: (status) => set({ wsStatus: status }),
}));
