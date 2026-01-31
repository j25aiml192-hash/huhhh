/**
 * Settings Page
 *
 * User preferences and accessibility options.
 */

import { useSettingsStore } from '../stores/settingsStore';
import { clearAllData, getStorageStats } from '../lib/db';
import { useState, useEffect } from 'react';
import './SettingsPage.css';

export function SettingsPage() {
    const {
        backendUrl,
        setBackendUrl,
        fontScale,
        setFontScale,
        highContrast,
        setHighContrast,
        reducedMotion,
        setReducedMotion,
        showConfidence,
        setShowConfidence,
        autoScroll,
        setAutoScroll,
        saveHistory,
        setSaveHistory,
        resetToDefaults,
    } = useSettingsStore();

    const [storageStats, setStorageStats] = useState({
        sessions: 0,
        transcripts: 0,
        memories: 0,
    });

    useEffect(() => {
        getStorageStats().then(setStorageStats);
    }, []);

    const handleClearData = async () => {
        if (
            confirm(
                'Delete all local data? This includes sessions, transcripts, and memories. This cannot be undone.'
            )
        ) {
            await clearAllData();
            setStorageStats({ sessions: 0, transcripts: 0, memories: 0 });
        }
    };

    return (
        <div className="settings-page">
            <h1>Settings</h1>

            <section className="settings-section">
                <h2>Backend</h2>
                <label htmlFor="backend-url">Backend URL</label>
                <input
                    id="backend-url"
                    type="url"
                    value={backendUrl}
                    onChange={(e) => setBackendUrl(e.target.value)}
                    placeholder="http://192.168.1.100:8000"
                />
                <p className="setting-help">
                    Enter your laptop's IP address and port for the ArthSetu backend.
                </p>
            </section>

            <section className="settings-section">
                <h2>Accessibility</h2>

                <div className="setting-row">
                    <label htmlFor="font-scale">Font Size</label>
                    <select
                        id="font-scale"
                        value={fontScale}
                        onChange={(e) => setFontScale(parseFloat(e.target.value))}
                    >
                        <option value="1.0">Normal</option>
                        <option value="1.25">Large</option>
                        <option value="1.5">Extra Large</option>
                        <option value="1.75">Huge</option>
                    </select>
                </div>

                <div className="setting-row">
                    <label htmlFor="high-contrast">High Contrast</label>
                    <input
                        id="high-contrast"
                        type="checkbox"
                        checked={highContrast}
                        onChange={(e) => setHighContrast(e.target.checked)}
                    />
                </div>

                <div className="setting-row">
                    <label htmlFor="reduced-motion">Reduced Motion</label>
                    <input
                        id="reduced-motion"
                        type="checkbox"
                        checked={reducedMotion}
                        onChange={(e) => setReducedMotion(e.target.checked)}
                    />
                </div>
            </section>

            <section className="settings-section">
                <h2>Captions</h2>

                <div className="setting-row">
                    <label htmlFor="show-confidence">Show Confidence</label>
                    <input
                        id="show-confidence"
                        type="checkbox"
                        checked={showConfidence}
                        onChange={(e) => setShowConfidence(e.target.checked)}
                    />
                </div>

                <div className="setting-row">
                    <label htmlFor="auto-scroll">Auto-scroll</label>
                    <input
                        id="auto-scroll"
                        type="checkbox"
                        checked={autoScroll}
                        onChange={(e) => setAutoScroll(e.target.checked)}
                    />
                </div>
            </section>

            <section className="settings-section">
                <h2>Privacy</h2>

                <div className="setting-row">
                    <label htmlFor="save-history">Save History Locally</label>
                    <input
                        id="save-history"
                        type="checkbox"
                        checked={saveHistory}
                        onChange={(e) => setSaveHistory(e.target.checked)}
                    />
                </div>

                <div className="storage-info">
                    <p>Local storage: {storageStats.sessions} sessions, {storageStats.transcripts} transcripts, {storageStats.memories} memories</p>
                </div>

                <button className="btn btn-danger btn-block" onClick={handleClearData}>
                    Clear All Local Data
                </button>
            </section>

            <section className="settings-section">
                <button className="btn btn-secondary btn-block" onClick={resetToDefaults}>
                    Reset to Defaults
                </button>
            </section>

            <footer className="settings-footer">
                <p>ArthSetu v1.0.0</p>
                <p>Privacy-first • Local-only • Open Source</p>
            </footer>
        </div>
    );
}
