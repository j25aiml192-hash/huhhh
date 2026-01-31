import { Link } from 'react-router-dom';
import { useConnectionStore } from '../stores/connectionStore';

export default function HomePage() {
    const { isConnected } = useConnectionStore();

    return (
        <main className="page" role="main">
            <a href="#main-content" className="skip-link">Skip to main content</a>

            <header className="page-header">
                <h1 className="page-title">ArthSetu</h1>
                <div className="flex items-center gap-2">
                    <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`} />
                    <span className="text-muted">
                        {isConnected ? 'Connected' : 'Offline'}
                    </span>
                </div>
            </header>

            <div id="main-content" className="flex flex-col gap-4" style={{ flex: 1 }}>
                <p className="text-muted text-center mb-4">
                    Your private conversation assistant
                </p>

                <Link to="/live" className="btn btn-primary btn-large" style={{ width: '100%' }}>
                    <span aria-hidden="true">🎙️</span>
                    Start Live Captions
                </Link>

                <Link to="/suggest" className="btn btn-large" style={{ width: '100%' }}>
                    <span aria-hidden="true">💬</span>
                    What Should I Say?
                </Link>

                <Link to="/history" className="btn" style={{ width: '100%' }}>
                    <span aria-hidden="true">📋</span>
                    Session History
                </Link>

                <Link to="/memory" className="btn" style={{ width: '100%' }}>
                    <span aria-hidden="true">🧠</span>
                    Memory Recall
                </Link>
            </div>

            <nav className="nav" aria-label="Main navigation">
                <Link to="/" className="nav-link active">
                    <span aria-hidden="true">🏠</span>
                    Home
                </Link>
                <Link to="/live" className="nav-link">
                    <span aria-hidden="true">🎙️</span>
                    Live
                </Link>
                <Link to="/history" className="nav-link">
                    <span aria-hidden="true">📋</span>
                    History
                </Link>
                <Link to="/settings" className="nav-link">
                    <span aria-hidden="true">⚙️</span>
                    Settings
                </Link>
            </nav>
        </main>
    );
}
