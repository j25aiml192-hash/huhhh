import { create } from 'zustand';

interface Session {
    id: string;
    createdAt: Date;
}

interface SessionState {
    currentSession: Session | null;
    startSession: () => void;
    endSession: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
    currentSession: null,

    startSession: () => set({
        currentSession: {
            id: crypto.randomUUID(),
            createdAt: new Date(),
        },
    }),

    endSession: () => set({ currentSession: null }),
}));
