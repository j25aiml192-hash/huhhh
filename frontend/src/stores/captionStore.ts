import { create } from 'zustand';

interface Caption {
    id: string;
    text: string;
    timestamp: Date;
}

interface CaptionState {
    captions: Caption[];
    partialCaption: string;
    addCaption: (caption: Caption) => void;
    updatePartial: (text: string) => void;
    clearCaptions: () => void;
}

export const useCaptionStore = create<CaptionState>((set) => ({
    captions: [],
    partialCaption: '',

    addCaption: (caption) => set((state) => ({
        captions: [...state.captions, caption],
    })),

    updatePartial: (text) => set({ partialCaption: text }),

    clearCaptions: () => set({ captions: [], partialCaption: '' }),
}));
