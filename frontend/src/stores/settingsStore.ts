import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type FontSize = 'small' | 'medium' | 'large';

interface SettingsState {
    backendUrl: string;
    fontSize: FontSize;
    setBackendUrl: (url: string) => void;
    setFontSize: (size: FontSize) => void;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            backendUrl: import.meta.env.VITE_BACKEND_URL || 'https://192.168.1.100',
            fontSize: 'medium',

            setBackendUrl: (url) => set({ backendUrl: url }),
            setFontSize: (size) => set({ fontSize: size }),
        }),
        {
            name: 'arthsetu-settings',
        }
    )
);
