/**
 * Settings Store
 *
 * User preferences with persistence.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
    // Backend configuration
    backendUrl: string;

    // Display preferences
    fontScale: number; // 1.0 = normal, 1.5 = large
    highContrast: boolean;
    reducedMotion: boolean;

    // Caption preferences
    showConfidence: boolean;
    autoScroll: boolean;

    // Privacy
    saveHistory: boolean;

    // Actions
    setBackendUrl: (url: string) => void;
    setFontScale: (scale: number) => void;
    setHighContrast: (enabled: boolean) => void;
    setReducedMotion: (enabled: boolean) => void;
    setShowConfidence: (show: boolean) => void;
    setAutoScroll: (auto: boolean) => void;
    setSaveHistory: (save: boolean) => void;
    resetToDefaults: () => void;
}

const DEFAULT_BACKEND_URL =
    import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';

const defaults = {
    backendUrl: DEFAULT_BACKEND_URL,
    fontScale: 1.0,
    highContrast: false,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    showConfidence: false,
    autoScroll: true,
    saveHistory: true,
};

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            ...defaults,

            setBackendUrl: (url) => set({ backendUrl: url }),
            setFontScale: (scale) => set({ fontScale: Math.max(0.8, Math.min(2.0, scale)) }),
            setHighContrast: (enabled) => set({ highContrast: enabled }),
            setReducedMotion: (enabled) => set({ reducedMotion: enabled }),
            setShowConfidence: (show) => set({ showConfidence: show }),
            setAutoScroll: (auto) => set({ autoScroll: auto }),
            setSaveHistory: (save) => set({ saveHistory: save }),
            resetToDefaults: () => set(defaults),
        }),
        {
            name: 'arthsetu-settings',
        }
    )
);
