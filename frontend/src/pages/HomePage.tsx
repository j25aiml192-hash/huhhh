/**
 * Home Page
 *
 * Landing page with:
 * - Session start/stop
 * - Connection status
 * - Quick actions
 */

import { useNavigate } from 'react-router-dom';
import { useSessionStore } from '../stores/sessionStore';
import { useConnectionStore } from '../stores/connectionStore';
import './HomePage.css';

export function HomePage() {
    const navigate = useNavigate();
    const { currentSession, createSession, endSession, isLoading } =
        useSessionStore();
    const { backendHealth, canUseLiveFeatures } = useConnectionStore();

    const handleStartSession = async () => {
        await createSession();
        navigate('/captions');
    };

    const handleEndSession = async () => {
        await endSession();
    };

    const handleContinueSession = () => {
        navigate('/captions');
    };

    const isReady = canUseLiveFeatures();

    return (
        <div className="home-page">
            <header className="home-header">
                <h1 className="home-title">ArthSetu</h1>
                <p className="home-subtitle">Your conversation companion</p>
            </header>

            <section className="home-status" aria-label="System status">
                <div className="status-card">
                    <span className="status-icon" aria-hidden="true">
                        {isReady ? '✓' : backendHealth === 'loading' ? '⋯' : '!'}
                    </span>
                    <div className="status-info">
                        <span className="status-label">
                            {isReady
                                ? 'Ready'
                                : backendHealth === 'loading'
                                    ? 'Loading AI models...'
                                    : 'Backend unavailable'}
                        </span>
                        <span className="status-detail">
                            {isReady
                                ? 'All systems operational'
                                : 'Some features may be limited'}
                        </span>
                    </div>
                </div>
            </section>

            <section className="home-actions">
                {currentSession ? (
                    <>
                        <div className="session-info">
                            <p>
                                You have an active session
                                {currentSession.title && `: ${currentSession.title}`}
                            </p>
                            <p className="session-meta">
                                {currentSession.entryCount} entries •{' '}
                                {new Date(currentSession.updatedAt).toLocaleTimeString()}
                            </p>
                        </div>

                        <button
                            className="btn btn-primary btn-lg btn-block"
                            onClick={handleContinueSession}
                        >
                            Continue Session
                        </button>

                        <button
                            className="btn btn-secondary btn-block"
                            onClick={handleEndSession}
                            disabled={isLoading}
                        >
                            End Session
                        </button>
                    </>
                ) : (
                    <button
                        className="btn btn-primary btn-lg btn-block"
                        onClick={handleStartSession}
                        disabled={isLoading || !isReady}
                    >
                        {isLoading ? 'Starting...' : 'Start New Session'}
                    </button>
                )}
            </section>

            <section className="home-features">
                <h2 className="sr-only">Features</h2>
                <div className="feature-grid">
                    <button
                        className="feature-card"
                        onClick={() => navigate('/history')}
                        aria-label="View session history"
                    >
                        <span className="feature-icon" aria-hidden="true">
                            📋
                        </span>
                        <span className="feature-name">History</span>
                    </button>

                    <button
                        className="feature-card"
                        onClick={() => navigate('/memory')}
                        aria-label="Search memories"
                    >
                        <span className="feature-icon" aria-hidden="true">
                            🧠
                        </span>
                        <span className="feature-name">Memory</span>
                    </button>

                    <button
                        className="feature-card"
                        onClick={() => navigate('/settings')}
                        aria-label="Settings"
                    >
                        <span className="feature-icon" aria-hidden="true">
                            ⚙️
                        </span>
                        <span className="feature-name">Settings</span>
                    </button>
                </div>
            </section>
        </div>
    );
}
