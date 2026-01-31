/**
 * Session Store
 *
 * Manages conversation session lifecycle and sync with backend.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
    saveSession,
    getAllSessions,
    deleteSession as deleteLocalSession,
    type StoredSession,
} from '../lib/db';
import { api } from '../services/api';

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
    // Current active session
    currentSession: Session | null;

    // All sessions (for history)
    sessions: Session[];

    // Loading states
    isLoading: boolean;
    isSyncing: boolean;
    error: string | null;

    // Actions
    createSession: (title?: string) => Promise<Session | null>;
    endSession: () => Promise<void>;
    loadSessions: () => Promise<void>;
    deleteSession: (id: string) => Promise<void>;
    setCurrentSession: (session: Session | null) => void;
    syncWithBackend: () => Promise<void>;
    clearError: () => void;
}

export const useSessionStore = create<SessionState>()(
    persist(
        (set, get) => ({
            currentSession: null,
            sessions: [],
            isLoading: false,
            isSyncing: false,
            error: null,

            createSession: async (title?: string) => {
                set({ isLoading: true, error: null });
                try {
                    // Try backend first
                    const response = await api.createSession(title);

                    const session: Session = {
                        id: response.id,
                        title: response.title,
                        createdAt: response.created_at,
                        updatedAt: response.updated_at,
                        state: response.state as Session['state'],
                        entryCount: response.entry_count,
                        isActive: true,
                    };

                    // Save locally
                    await saveSession({
                        id: session.id,
                        title: session.title,
                        createdAt: session.createdAt,
                        updatedAt: session.updatedAt,
                        state: session.state,
                        entryCount: session.entryCount,
                        syncedWithBackend: true,
                    });

                    set({
                        currentSession: session,
                        sessions: [session, ...get().sessions],
                        isLoading: false,
                    });

                    return session;
                } catch (e) {
                    // Offline fallback - create local session
                    const session: Session = {
                        id: crypto.randomUUID(),
                        title: title || null,
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                        state: 'CREATED',
                        entryCount: 0,
                        isActive: true,
                    };

                    await saveSession({
                        ...session,
                        syncedWithBackend: false,
                    });

                    set({
                        currentSession: session,
                        sessions: [session, ...get().sessions],
                        isLoading: false,
                        error: 'Offline mode - session will sync when backend is available',
                    });

                    return session;
                }
            },

            endSession: async () => {
                const { currentSession } = get();
                if (!currentSession) return;

                set({ isLoading: true });
                try {
                    await api.endSession(currentSession.id);
                } catch (e) {
                    // Ignore - session ended locally
                    console.warn('Failed to end session on backend:', e);
                }

                // Update local state
                const endedSession: Session = {
                    ...currentSession,
                    state: 'ENDED',
                    isActive: false,
                    updatedAt: new Date().toISOString(),
                };

                await saveSession({
                    ...endedSession,
                    syncedWithBackend: true,
                });

                set((state) => ({
                    currentSession: null,
                    sessions: state.sessions.map((s) =>
                        s.id === endedSession.id ? endedSession : s
                    ),
                    isLoading: false,
                }));
            },

            loadSessions: async () => {
                set({ isLoading: true });
                try {
                    // Load from IndexedDB first (fast)
                    const localSessions = await getAllSessions();
                    set({
                        sessions: localSessions.map((s) => ({
                            id: s.id,
                            title: s.title,
                            createdAt: s.createdAt,
                            updatedAt: s.updatedAt,
                            state: s.state as Session['state'],
                            entryCount: s.entryCount,
                            isActive: s.state === 'ACTIVE',
                        })),
                    });

                    // Then sync from backend
                    await get().syncWithBackend();
                } catch (e) {
                    console.error('Failed to load sessions:', e);
                } finally {
                    set({ isLoading: false });
                }
            },

            deleteSession: async (id: string) => {
                try {
                    await api.deleteSession(id);
                } catch (e) {
                    console.warn('Failed to delete on backend:', e);
                }

                await deleteLocalSession(id);

                set((state) => ({
                    sessions: state.sessions.filter((s) => s.id !== id),
                    currentSession:
                        state.currentSession?.id === id ? null : state.currentSession,
                }));
            },

            setCurrentSession: (session) => {
                set({ currentSession: session });
            },

            syncWithBackend: async () => {
                set({ isSyncing: true });
                try {
                    const remoteSessions = await api.listSessions();

                    // Merge with local
                    const merged = remoteSessions.map((r) => ({
                        id: r.id,
                        title: r.title,
                        createdAt: r.created_at,
                        updatedAt: r.updated_at,
                        state: r.state as Session['state'],
                        entryCount: r.entry_count,
                        isActive: r.is_active,
                    }));

                    // Update IndexedDB
                    for (const session of merged) {
                        await saveSession({
                            ...session,
                            syncedWithBackend: true,
                        });
                    }

                    set({ sessions: merged, isSyncing: false });
                } catch (e) {
                    console.warn('Sync failed, using local data:', e);
                    set({ isSyncing: false });
                }
            },

            clearError: () => set({ error: null }),
        }),
        {
            name: 'arthsetu-session',
            partialize: (state) => ({
                currentSession: state.currentSession,
            }),
        }
    )
);
