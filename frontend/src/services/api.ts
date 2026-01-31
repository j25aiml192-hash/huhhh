import { useSettingsStore } from '../stores/settingsStore';
import type {
    SessionSummary,
    MemorySearchResponse,
    SuggestionResponse,
    HealthStatus,
} from '../types/api';

function getBackendUrl(): string {
    return useSettingsStore.getState().backendUrl;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${getBackendUrl()}${path}`;
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
    });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.json() as Promise<T>;
}

export async function checkHealth(): Promise<HealthStatus> {
    return apiFetch('/health/');
}

export async function checkReady(): Promise<HealthStatus> {
    return apiFetch('/health/ready');
}

export async function createSession(title?: string): Promise<SessionSummary> {
    return apiFetch('/api/sessions/', {
        method: 'POST',
        body: JSON.stringify({ title: title || null }),
    });
}

export async function listSessions(limit = 50): Promise<SessionSummary[]> {
    return apiFetch(`/api/sessions/?limit=${limit}`);
}

export async function endSession(id: string): Promise<{ status: string }> {
    return apiFetch(`/api/sessions/${id}/end`, { method: 'POST' });
}

export async function deleteSession(id: string): Promise<{ status: string }> {
    return apiFetch(`/api/sessions/${id}`, { method: 'DELETE' });
}

export async function getSuggestions(
    lastUtterance: string,
    _context?: string,
    sessionId?: string
): Promise<SuggestionResponse> {
    return apiFetch('/api/suggest/', {
        method: 'POST',
        body: JSON.stringify({
            last_utterance: lastUtterance,
            context: '',
            session_id: sessionId || null,
            n_suggestions: 3,
        }),
    });
}

export async function searchMemories(query: string, nResults = 5): Promise<MemorySearchResponse> {
    return apiFetch('/api/memory/search', {
        method: 'POST',
        body: JSON.stringify({ query, n_results: nResults }),
    });
}

export const api = {
    checkHealth,
    checkReady,
    createSession,
    listSessions,
    endSession,
    deleteSession,
    getSuggestions,
    searchMemories,
};
