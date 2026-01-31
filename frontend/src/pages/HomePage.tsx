import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessionStore } from '../stores/sessionStore';
import { useConnectionStore } from '../stores/connectionStore';
import './HomePage.css';

export function HomePage(): React.ReactElement {
    const navigate = useNavigate();
    const { currentSession, createSession, endSession, isLoading } = useSessionStore();
    const { backendHealth, canUseLiveFeatures } = useConnectionStore();

    const handleStartSession = async (): Promise<void> => {
        await createSession();
        navigate('/captions');
    };

    const handleEndSession = async (): Promise<void> => {
        await endSession();
    };

    const handleContinueSession = (): void => {
        navigate('/captions');
    };

    const isReady = canUseLiveFeatures();

    return (
        <div className="home-page">
            <header className="home-header">
                <h1 className="home-title">ArthSetu</h1>
                <p className="home-subtitle">Your conversation companion</p>
            </header>

            <section className="home-status">
                <div className="status-card">
                    <span className="status-icon">
                        {isReady ? '✓' : backendHealth === 'loading' ? '⋯' : '!'}
                    </span>
                    <div className="status-info">
                        <span className="status-label">
                            {isReady ? 'Ready' : backendHealth === 'loading' ? 'Loading AI...' : 'Backend unavailable'}
                        </span>
                    </div>
                </div>
            </section>

            <section className="home-actions">
                {currentSession ? (
                    <>
                        <button className="btn btn-primary btn-block" onClick={handleContinueSession}>
                            Continue Session
                        </button>
                        <button className="btn btn-secondary btn-block" onClick={() => void handleEndSession()} disabled={isLoading}>
                            End Session
                        </button>
                    </>
                ) : (
                    <button
                        className="btn btn-primary btn-block"
                        onClick={() => void handleStartSession()}
                        disabled={isLoading || !isReady}
                    >
                        {isLoading ? 'Starting...' : 'Start New Session'}
                    </button>
                )}
            </section>

            <section className="home-features">
                <div className="feature-grid">
                    <button className="feature-card" onClick={() => navigate('/history')}>
                        <span>📋</span>
                        <span>History</span>
                    </button>
                    <button className="feature-card" onClick={() => navigate('/memory')}>
                        <span>🧠</span>
                        <span>Memory</span>
                    </button>
                    <button className="feature-card" onClick={() => navigate('/settings')}>
                        <span>⚙️</span>
                        <span>Settings</span>
                    </button>
                </div>
            </section>
        </div>
    );
}
