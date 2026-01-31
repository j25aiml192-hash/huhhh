/**
 * API Service
 *
 * HTTP client for backend REST endpoints.
 * Handles errors gracefully for offline scenarios.
 */

import { useSettingsStore } from '../stores/settingsStore';

// Types matching backend schemas
export interface SessionSummary {
    id: string;
    created_at: string;
    updated_at: string;
    title: string | null;
    entry_count: number;
    state: string;
    is_active: boolean;
}

export interface SessionDetail extends SessionSummary {
    transcript: TranscriptEntry[];
    context_summary: string;
}

export interface TranscriptEntry {
    text: string;
    timestamp: string;
    speaker: string;
    confidence: number;
    is_partial: boolean;
}

export interface SuggestionResponse {
    suggestions: string[];
    session_id: string | null;
    model_used: boolean;
    generation_ms: number;
}

export interface MemoryResult {
    id: string;
    text: string;
    session_id: string;
    timestamp: string;
    category: string;
    score: number;
}

export interface MemorySearchResponse {
    results: MemoryResult[];
    query: string;
    total_memories: number;
}

export interface HealthStatus {
    status: string;
    models?: {
        whisper: string;
        llm: string;
        embeddings: string;
        all_loaded: boolean;
        load_duration_ms: number;
    };
}

// Error class for API failures
export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public isOffline: boolean = false
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

// Helper to get backend URL
function getBackendUrl(): string {
    return useSettingsStore.getState().backendUrl;
}

// Generic fetch wrapper with error handling
async function apiFetch<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const url = `${getBackendUrl()}${path}`;

    try {
        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new ApiError(
                errorData.detail || `HTTP ${response.status}`,
                response.status
            );
        }

        return response.json();
    } catch (e) {
        if (e instanceof ApiError) throw e;

        // Network error = offline
        throw new ApiError('Backend unavailable', 0, true);
    }
}

// ============================================
// Health
// ============================================

export async function checkHealth(): Promise<HealthStatus> {
    return apiFetch('/health/');
}

export async function checkReady(): Promise<HealthStatus> {
    return apiFetch('/health/ready');
}

// ============================================
// Sessions
// ============================================

export async function createSession(title?: string): Promise<SessionSummary> {
    return apiFetch('/api/sessions/', {
        method: 'POST',
        body: JSON.stringify({ title: title || null }),
    });
}

export async function listSessions(limit = 50): Promise<SessionSummary[]> {
    return apiFetch(`/api/sessions/?limit=${limit}`);
}

export async function getSession(id: string): Promise<SessionDetail> {
    return apiFetch(`/api/sessions/${id}`);
}

export async function endSession(id: string): Promise<{ status: string }> {
    return apiFetch(`/api/sessions/${id}/end`, { method: 'POST' });
}

export async function deleteSession(id: string): Promise<{ status: string }> {
    return apiFetch(`/api/sessions/${id}`, { method: 'DELETE' });
}

// ============================================
// Suggestions
// ============================================

export async function getSuggestions(
    lastUtterance: string,
    context?: string,
    sessionId?: string
): Promise<SuggestionResponse> {
    return apiFetch('/api/suggest/', {
        method: 'POST',
        body: JSON.stringify({
            last_utterance: lastUtterance,
            context: context || '',
            session_id: sessionId || null,
            n_suggestions: 3,
        }),
    });
}

// ============================================
// Memory
// ============================================

export async function searchMemories(
    query: string,
    nResults = 5
): Promise<MemorySearchResponse> {
    return apiFetch('/api/memory/search', {
        method: 'POST',
        body: JSON.stringify({
            query,
            n_results: nResults,
        }),
    });
}

export async function getMemoryStats(): Promise<{
    total_memories: number;
    status: string;
}> {
    return apiFetch('/api/memory/stats');
}

export async function deleteMemory(id: string): Promise<{ status: string }> {
    return apiFetch(`/api/memory/${id}`, { method: 'DELETE' });
}

// ============================================
// Export API object
// ============================================

export const api = {
    // Health
    checkHealth,
    checkReady,

    // Sessions
    createSession,
    listSessions,
    getSession,
    endSession,
    deleteSession,

    // Suggestions
    getSuggestions,

    // Memory
    searchMemories,
    getMemoryStats,
    deleteMemory,
};
