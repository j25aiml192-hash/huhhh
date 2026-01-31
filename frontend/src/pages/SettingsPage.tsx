import React, { useState, useEffect, ChangeEvent } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import './SettingsPage.css';

interface StorageStats {
    sessions: number;
    transcripts: number;
    memories: number;
}

export function SettingsPage(): React.ReactElement {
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

    const [storageStats, setStorageStats] = useState<StorageStats>({
        sessions: 0,
        transcripts: 0,
        memories: 0,
    });

    useEffect(() => {
        // Placeholder - would load from IndexedDB
        setStorageStats({ sessions: 0, transcripts: 0, memories: 0 });
    }, []);

    const handleClearData = (): void => {
        if (confirm('Delete all local data?')) {
            setStorageStats({ sessions: 0, transcripts: 0, memories: 0 });
        }
    };

    const handleBackendUrlChange = (e: ChangeEvent<HTMLInputElement>): void => {
        setBackendUrl(e.target.value);
    };

    const handleFontScaleChange = (e: ChangeEvent<HTMLSelectElement>): void => {
        setFontScale(parseFloat(e.target.value));
    };

    const handleHighContrastChange = (e: ChangeEvent<HTMLInputElement>): void => {
        setHighContrast(e.target.checked);
    };

    const handleReducedMotionChange = (e: ChangeEvent<HTMLInputElement>): void => {
        setReducedMotion(e.target.checked);
    };

    const handleShowConfidenceChange = (e: ChangeEvent<HTMLInputElement>): void => {
        setShowConfidence(e.target.checked);
    };

    const handleAutoScrollChange = (e: ChangeEvent<HTMLInputElement>): void => {
        setAutoScroll(e.target.checked);
    };

    const handleSaveHistoryChange = (e: ChangeEvent<HTMLInputElement>): void => {
        setSaveHistory(e.target.checked);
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
                    onChange={handleBackendUrlChange}
                    placeholder="http://192.168.1.100:8000"
                />
                <p className="setting-help">
                    Enter your laptop&apos;s IP address and port for the ArthSetu backend.
                </p>
            </section>

            <section className="settings-section">
                <h2>Accessibility</h2>

                <div className="setting-row">
                    <label htmlFor="font-scale">Font Size</label>
                    <select
                        id="font-scale"
                        value={fontScale}
                        onChange={handleFontScaleChange}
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
                        onChange={handleHighContrastChange}
                    />
                </div>

                <div className="setting-row">
                    <label htmlFor="reduced-motion">Reduced Motion</label>
                    <input
                        id="reduced-motion"
                        type="checkbox"
                        checked={reducedMotion}
                        onChange={handleReducedMotionChange}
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
                        onChange={handleShowConfidenceChange}
                    />
                </div>

                <div className="setting-row">
                    <label htmlFor="auto-scroll">Auto-scroll</label>
                    <input
                        id="auto-scroll"
                        type="checkbox"
                        checked={autoScroll}
                        onChange={handleAutoScrollChange}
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
                        onChange={handleSaveHistoryChange}
                    />
                </div>

                <div className="storage-info">
                    <p>
                        Local storage: {storageStats.sessions} sessions,{' '}
                        {storageStats.transcripts} transcripts, {storageStats.memories}{' '}
                        memories
                    </p>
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
