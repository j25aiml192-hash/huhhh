import React, { useState, useEffect } from 'react';
import { useSessionStore } from '../stores/sessionStore';
import { useCaptionStore } from '../stores/captionStore';
import { api } from '../services/api';
import { SuggestionList } from '../components/SuggestionCard';
import './SuggestionsPage.css';

export function SuggestionsPage(): React.ReactElement {
    const { currentSession } = useSessionStore();
    const { captions } = useCaptionStore();

    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lastContext, setLastContext] = useState('');

    const lastCaption = captions.filter((c) => !c.isPartial).slice(-1)[0];
    const lastUtterance = lastCaption?.text || '';

    const fetchSuggestions = async (): Promise<void> => {
        if (!lastUtterance) {
            setError('No recent conversation.');
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.getSuggestions(lastUtterance, undefined, currentSession?.id);
            setSuggestions(response.suggestions);
            setLastContext(lastUtterance);
        } catch (e) {
            console.error('Failed to get suggestions:', e);
            setError('Unable to generate suggestions.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (lastUtterance && lastUtterance !== lastContext) {
            void fetchSuggestions();
        }
    }, [lastUtterance, lastContext]);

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
                <SuggestionList suggestions={suggestions} isLoading={isLoading} error={error} />
            </main>

            <footer className="suggestions-footer">
                <button
                    className="btn btn-primary btn-block"
                    onClick={() => void fetchSuggestions()}
                    disabled={isLoading || !lastUtterance}
                >
                    {isLoading ? 'Generating...' : 'Refresh Suggestions'}
                </button>
            </footer>
        </div>
    );
}
