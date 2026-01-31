/**
 * API Service
 * 
 * All REST API calls to the backend.
 */

import { useSettingsStore } from '../stores/settingsStore';

function getBaseUrl(): string {
    return useSettingsStore.getState().backendUrl;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${getBaseUrl()}${path}`;

    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
    });

    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }

    return response.json();
}

export const api = {
    // Health
    async checkHealth(): Promise<{ status: string }> {
        return request('/health/');
    },

    // Suggestions
    async getSuggestions(lastUtterance: string, context?: string): Promise<{ suggestions: string[] }> {
        return request('/api/suggest/', {
            method: 'POST',
            body: JSON.stringify({
                last_utterance: lastUtterance,
                context,
                n_suggestions: 3,
            }),
        });
    },

    // Sessions
    async listSessions(): Promise<Array<{
        id: string;
        created_at: string;
        updated_at: string;
        title: string | null;
        entry_count: number;
        is_active: boolean;
    }>> {
        return request('/api/sessions/');
    },

    async getSession(id: string): Promise<{
        id: string;
        transcript: Array<{ text: string; timestamp: string; speaker: string }>;
    }> {
        return request(`/api/sessions/${id}`);
    },

    async deleteSession(id: string): Promise<{ status: string }> {
        return request(`/api/sessions/${id}`, { method: 'DELETE' });
    },

    // Memory
    async searchMemories(query: string): Promise<{
        results: Array<{
            id: string;
            text: string;
            session_id: string;
            timestamp: string;
            category: string;
            score: number;
        }>;
    }> {
        return request('/api/memory/search', {
            method: 'POST',
            body: JSON.stringify({ query, n_results: 10 }),
        });
    },
};
