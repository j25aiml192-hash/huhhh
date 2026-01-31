import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { StatusBar } from './components/StatusBar';
import { Navigation } from './components/Navigation';
import { HomePage } from './pages/HomePage';
import { CaptionsPage } from './pages/CaptionsPage';
import { SuggestionsPage } from './pages/SuggestionsPage';
import { HistoryPage } from './pages/HistoryPage';
import { MemoryPage } from './pages/MemoryPage';
import { SettingsPage } from './pages/SettingsPage';
import './styles/index.css';

export function App(): React.ReactElement {
    return (
        <BrowserRouter>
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
        </BrowserRouter>
    );
}
