import { create } from 'zustand';

export interface Caption {
    id: string;
    text: string;
    timestamp: string;
    speaker: 'user' | 'other';
    confidence: number;
    isPartial: boolean;
}

interface CaptionState {
    captions: Caption[];
    partialCaption: Caption | null;
    isListening: boolean;
    isPaused: boolean;
    sessionId: string | null;
    addCaption: (caption: Caption) => void;
    setPartialCaption: (caption: Caption | null) => void;
    clearCaptions: () => void;
    setIsListening: (listening: boolean) => void;
    setIsPaused: (paused: boolean) => void;
    setSessionId: (id: string | null) => void;
    loadCaptions: (captions: Caption[]) => void;
}

export const useCaptionStore = create<CaptionState>()((set, get) => ({
    captions: [],
    partialCaption: null,
    isListening: false,
    isPaused: false,
    sessionId: null,

    addCaption: (caption: Caption): void => {
        set({
            captions: [...get().captions, caption],
            partialCaption: null,
        });
    },

    setPartialCaption: (caption: Caption | null): void => {
        set({ partialCaption: caption });
    },

    clearCaptions: (): void => {
        set({ captions: [], partialCaption: null });
    },

    setIsListening: (listening: boolean): void => {
        set({ isListening: listening });
        if (!listening) {
            set({ partialCaption: null, isPaused: false });
        }
    },

    setIsPaused: (paused: boolean): void => {
        set({ isPaused: paused });
    },

    setSessionId: (id: string | null): void => {
        set({ sessionId: id });
        if (!id) {
            set({ captions: [], partialCaption: null });
        }
    },

    loadCaptions: (captions: Caption[]): void => {
        set({ captions });
    },
}));
