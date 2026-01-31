import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import LiveCaptionsPage from './pages/LiveCaptionsPage';
import SuggestionsPage from './pages/SuggestionsPage';
import HistoryPage from './pages/HistoryPage';
import MemoryPage from './pages/MemoryPage';
import SettingsPage from './pages/SettingsPage';

function App() {
    return (
        <div className="app">
            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/live" element={<LiveCaptionsPage />} />
                <Route path="/suggest" element={<SuggestionsPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/memory" element={<MemoryPage />} />
                <Route path="/settings" element={<SettingsPage />} />
            </Routes>
        </div>
    );
}

export default App;
