/**
 * Caption Store
 *
 * Manages live transcription state with partial/final handling.
 */

import { create } from 'zustand';
import { saveTranscript, type StoredTranscript } from '../lib/db';

export interface Caption {
    id: string;
    text: string;
    timestamp: string;
    speaker: 'user' | 'other';
    confidence: number;
    isPartial: boolean;
}

interface CaptionState {
    // Current live captions
    captions: Caption[];

    // Partial (in-progress) caption
    partialCaption: Caption | null;

    // UI state
    isListening: boolean;
    isPaused: boolean;

    // Session context
    sessionId: string | null;

    // Actions
    addCaption: (caption: Caption) => void;
    setPartialCaption: (caption: Caption | null) => void;
    clearCaptions: () => void;
    setIsListening: (listening: boolean) => void;
    setIsPaused: (paused: boolean) => void;
    setSessionId: (id: string | null) => void;

    // Batch operations
    loadCaptions: (captions: Caption[]) => void;
}

export const useCaptionStore = create<CaptionState>()((set, get) => ({
    captions: [],
    partialCaption: null,
    isListening: false,
    isPaused: false,
    sessionId: null,

    addCaption: (caption) => {
        const { sessionId, captions } = get();

        // Save to IndexedDB for persistence
        if (sessionId && !caption.isPartial) {
            const transcript: StoredTranscript = {
                id: caption.id,
                sessionId,
                text: caption.text,
                speaker: caption.speaker,
                timestamp: caption.timestamp,
                confidence: caption.confidence,
            };
            saveTranscript(transcript).catch(console.error);
        }

        set({
            captions: [...captions, caption],
            partialCaption: null, // Clear partial when final arrives
        });
    },

    setPartialCaption: (caption) => {
        set({ partialCaption: caption });
    },

    clearCaptions: () => {
        set({ captions: [], partialCaption: null });
    },

    setIsListening: (listening) => {
        set({ isListening: listening });
        if (!listening) {
            set({ partialCaption: null, isPaused: false });
        }
    },

    setIsPaused: (paused) => {
        set({ isPaused: paused });
    },

    setSessionId: (id) => {
        set({ sessionId: id });
        if (!id) {
            set({ captions: [], partialCaption: null });
        }
    },

    loadCaptions: (captions) => {
        set({ captions });
    },
}));
