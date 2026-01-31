import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
    backendUrl: string;
    fontScale: number;
    highContrast: boolean;
    reducedMotion: boolean;
    showConfidence: boolean;
    autoScroll: boolean;
    saveHistory: boolean;
    setBackendUrl: (url: string) => void;
    setFontScale: (scale: number) => void;
    setHighContrast: (enabled: boolean) => void;
    setReducedMotion: (enabled: boolean) => void;
    setShowConfidence: (show: boolean) => void;
    setAutoScroll: (auto: boolean) => void;
    setSaveHistory: (save: boolean) => void;
    resetToDefaults: () => void;
}

const DEFAULT_BACKEND_URL = 'http://localhost:8000';

const defaults = {
    backendUrl: DEFAULT_BACKEND_URL,
    fontScale: 1.0,
    highContrast: false,
    reducedMotion: false,
    showConfidence: false,
    autoScroll: true,
    saveHistory: true,
};

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            ...defaults,
            setBackendUrl: (url: string) => set({ backendUrl: url }),
            setFontScale: (scale: number) => set({ fontScale: Math.max(0.8, Math.min(2.0, scale)) }),
            setHighContrast: (enabled: boolean) => set({ highContrast: enabled }),
            setReducedMotion: (enabled: boolean) => set({ reducedMotion: enabled }),
            setShowConfidence: (show: boolean) => set({ showConfidence: show }),
            setAutoScroll: (auto: boolean) => set({ autoScroll: auto }),
            setSaveHistory: (save: boolean) => set({ saveHistory: save }),
            resetToDefaults: () => set(defaults),
        }),
        {
            name: 'arthsetu-settings',
        }
    )
);
