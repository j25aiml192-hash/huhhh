import { Link } from 'react-router-dom';
import { useSettingsStore } from '../stores/settingsStore';

export default function SettingsPage() {
    const { backendUrl, setBackendUrl, fontSize, setFontSize } = useSettingsStore();

    return (
        <main className="page" role="main" aria-label="Settings">
            <header className="page-header">
                <Link to="/" className="btn btn-icon" aria-label="Go back">
                    ←
                </Link>
                <h1 className="page-title">Settings</h1>
                <div />
            </header>

            <div className="flex flex-col gap-4" style={{ marginBottom: '80px' }}>
                {/* Backend URL */}
                <div className="card">
                    <h2 className="card-title">Backend URL</h2>
                    <p className="text-muted mb-2" style={{ fontSize: 'var(--font-size-sm)' }}>
                        Your laptop's IP address on the local network
                    </p>
                    <input
                        type="text"
                        className="input"
                        value={backendUrl}
                        onChange={(e) => setBackendUrl(e.target.value)}
                        placeholder="https://192.168.1.100"
                    />
                </div>

                {/* Font Size */}
                <div className="card">
                    <h2 className="card-title">Caption Font Size</h2>
                    <div className="flex gap-2">
                        {(['small', 'medium', 'large'] as const).map((size) => (
                            <button
                                key={size}
                                className={`btn ${fontSize === size ? 'btn-primary' : ''}`}
                                onClick={() => setFontSize(size)}
                                style={{ flex: 1 }}
                            >
                                {size.charAt(0).toUpperCase() + size.slice(1)}
                            </button>
                        ))}
                    </div>
                </div>

                {/* About */}
                <div className="card">
                    <h2 className="card-title">About ArthSetu</h2>
                    <p className="text-muted" style={{ fontSize: 'var(--font-size-sm)' }}>
                        Privacy-first conversation assistant for deaf and hard-of-hearing users.
                        All AI processing happens locally on your laptop.
                    </p>
                    <p className="text-muted mt-4" style={{ fontSize: 'var(--font-size-xs)' }}>
                        Version 1.0.0
                    </p>
                </div>

                {/* Privacy */}
                <div className="card">
                    <h2 className="card-title">Privacy</h2>
                    <ul className="text-muted" style={{ fontSize: 'var(--font-size-sm)', paddingLeft: 'var(--space-4)' }}>
                        <li>✓ All processing happens locally</li>
                        <li>✓ No data sent to the cloud</li>
                        <li>✓ No analytics or telemetry</li>
                        <li>✓ You control your data</li>
                    </ul>
                </div>
            </div>

            <nav className="nav" aria-label="Main navigation">
                <Link to="/" className="nav-link">🏠 Home</Link>
                <Link to="/live" className="nav-link">🎙️ Live</Link>
                <Link to="/history" className="nav-link">📋 History</Link>
                <Link to="/settings" className="nav-link active">⚙️ Settings</Link>
            </nav>
        </main>
    );
}
