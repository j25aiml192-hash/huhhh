/**
 * App Layout
 *
 * Root layout with status bar, navigation, and routing.
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import { StatusBar } from './components/StatusBar';
import { Navigation } from './components/Navigation';
import { HomePage } from './pages/HomePage';
import { CaptionsPage } from './pages/CaptionsPage';
import { SuggestionsPage } from './pages/SuggestionsPage';
import { HistoryPage } from './pages/HistoryPage';
import { MemoryPage } from './pages/MemoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { useSettingsStore } from './stores/settingsStore';
import { initDB } from './lib/db';
import './styles/index.css';

function AppContent() {
    const { fontScale, highContrast, reducedMotion } = useSettingsStore();

    // Apply accessibility settings to document
    useEffect(() => {
        const root = document.documentElement;
        root.setAttribute('data-font-scale', fontScale.toString());
        root.setAttribute('data-high-contrast', highContrast.toString());
        root.setAttribute('data-reduced-motion', reducedMotion.toString());
    }, [fontScale, highContrast, reducedMotion]);

    // Initialize IndexedDB
    useEffect(() => {
        initDB().catch(console.error);
    }, []);

    return (
        <>
            <a href="#main-content" className="skip-link">
                Skip to main content
            </a>

            <StatusBar />

            <main id="main-content">
                <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/captions" element={<CaptionsPage />} />
                    <Route path="/suggestions" element={<SuggestionsPage />} />
                    <Route path="/history" element={<HistoryPage />} />
                    <Route path="/memory" element={<MemoryPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                </Routes>
            </main>

            <Navigation />
        </>
    );
}

export function App() {
    return (
        <BrowserRouter>
            <AppContent />
        </BrowserRouter>
    );
}
