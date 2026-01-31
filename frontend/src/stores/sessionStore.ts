import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Session {
    id: string;
    title: string | null;
    createdAt: string;
    updatedAt: string;
    state: 'CREATED' | 'ACTIVE' | 'PAUSED' | 'ENDED';
    entryCount: number;
    isActive: boolean;
}

interface SessionState {
    currentSession: Session | null;
    sessions: Session[];
    isLoading: boolean;
    error: string | null;
    createSession: (title?: string) => Promise<Session | null>;
    endSession: () => Promise<void>;
    loadSessions: () => Promise<void>;
    deleteSession: (id: string) => Promise<void>;
    setCurrentSession: (session: Session | null) => void;
    clearError: () => void;
}

export const useSessionStore = create<SessionState>()(
    persist(
        (set, get) => ({
            currentSession: null,
            sessions: [],
            isLoading: false,
            error: null,

            createSession: async (title?: string): Promise<Session | null> => {
                set({ isLoading: true, error: null });
                const session: Session = {
                    id: crypto.randomUUID(),
                    title: title || null,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    state: 'CREATED',
                    entryCount: 0,
                    isActive: true,
                };
                set({
                    currentSession: session,
                    sessions: [session, ...get().sessions],
                    isLoading: false,
                });
                return session;
            },

            endSession: async (): Promise<void> => {
                const { currentSession } = get();
                if (!currentSession) return;
                const endedSession: Session = {
                    ...currentSession,
                    state: 'ENDED',
                    isActive: false,
                    updatedAt: new Date().toISOString(),
                };
                set((state) => ({
                    currentSession: null,
                    sessions: state.sessions.map((s) =>
                        s.id === endedSession.id ? endedSession : s
                    ),
                    isLoading: false,
                }));
            },

            loadSessions: async (): Promise<void> => {
                set({ isLoading: true });
                set({ isLoading: false });
            },

            deleteSession: async (id: string): Promise<void> => {
                set((state) => ({
                    sessions: state.sessions.filter((s) => s.id !== id),
                    currentSession:
                        state.currentSession?.id === id ? null : state.currentSession,
                }));
            },

            setCurrentSession: (session: Session | null): void => {
                set({ currentSession: session });
            },

            clearError: (): void => set({ error: null }),
        }),
        {
            name: 'arthsetu-session',
            partialize: (state) => ({
                currentSession: state.currentSession,
            }),
        }
    )
);
