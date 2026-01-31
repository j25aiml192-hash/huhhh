/**
 * Suggestions Page
 *
 * AI-powered response suggestions based on conversation context.
 */

import { useState, useEffect } from 'react';
import { useSessionStore } from '../stores/sessionStore';
import { useCaptionStore } from '../stores/captionStore';
import { api } from '../services/api';
import { SuggestionList } from '../components/SuggestionCard';
import './SuggestionsPage.css';

export function SuggestionsPage() {
    const { currentSession } = useSessionStore();
    const { captions } = useCaptionStore();

    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lastContext, setLastContext] = useState('');

    // Get last utterance from captions
    const lastCaption = captions.filter((c) => !c.isPartial).slice(-1)[0];
    const lastUtterance = lastCaption?.text || '';

    // Fetch suggestions
    const fetchSuggestions = async () => {
        if (!lastUtterance) {
            setError('No recent conversation to generate suggestions from.');
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const response = await api.getSuggestions(
                lastUtterance,
                undefined,
                currentSession?.id
            );
            setSuggestions(response.suggestions);
            setLastContext(lastUtterance);
        } catch (e) {
            console.error('Failed to get suggestions:', e);
            setError('Unable to generate suggestions. Backend may be unavailable.');
        } finally {
            setIsLoading(false);
        }
    };

    // Auto-fetch when page loads with new context
    useEffect(() => {
        if (lastUtterance && lastUtterance !== lastContext) {
            fetchSuggestions();
        }
    }, [lastUtterance]);

    return (
        <div className="suggestions-page">
            <header className="suggestions-header">
                <h1>Response Suggestions</h1>
                {lastUtterance && (
                    <div className="context-preview">
                        <span className="context-label">Based on:</span>
                        <p className="context-text">"{lastUtterance}"</p>
                    </div>
                )}
            </header>

            <main className="suggestions-content">
                <SuggestionList
                    suggestions={suggestions}
                    isLoading={isLoading}
                    error={error}
                />
            </main>

            <footer className="suggestions-footer">
                <button
                    className="btn btn-primary btn-block"
                    onClick={fetchSuggestions}
                    disabled={isLoading || !lastUtterance}
                >
                    {isLoading ? 'Generating...' : 'Refresh Suggestions'}
                </button>
            </footer>
        </div>
    );
}
