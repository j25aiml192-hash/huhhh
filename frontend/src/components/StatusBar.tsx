/**
 * Status Bar Component
 *
 * Shows connection status, privacy indicator, and backend health.
 * Always visible at top of screen.
 */

import { useEffect, useState } from 'react';
import { useConnectionStore } from '../stores/connectionStore';
import { api } from '../services/api';
import './StatusBar.css';

export function StatusBar() {
    const {
        wsStatus,
        backendHealth,
        isOnline,
        setBackendHealth,
        getStatusMessage,
    } = useConnectionStore();

    const [isChecking, setIsChecking] = useState(false);

    // Check backend health periodically
    useEffect(() => {
        const checkHealth = async () => {
            if (!isOnline) {
                setBackendHealth('unavailable');
                return;
            }

            setIsChecking(true);
            try {
                const response = await api.checkReady();
                if (response.status === 'ready') {
                    setBackendHealth('ready');
                } else {
                    setBackendHealth('loading');
                }
            } catch {
                setBackendHealth('unavailable');
            } finally {
                setIsChecking(false);
            }
        };

        checkHealth();
        const interval = setInterval(checkHealth, 30000); // Check every 30s

        return () => clearInterval(interval);
    }, [isOnline, setBackendHealth]);

    // Determine status indicator color
    const getStatusColor = () => {
        if (!isOnline) return 'status-offline';
        if (backendHealth === 'unavailable') return 'status-error';
        if (backendHealth === 'loading') return 'status-warning';
        if (wsStatus === 'connected') return 'status-success';
        if (wsStatus === 'connecting' || wsStatus === 'reconnecting')
            return 'status-warning';
        return 'status-neutral';
    };

    return (
        <div className="status-bar" role="status" aria-live="polite">
            <div className="status-indicator">
                <span className={`status-dot ${getStatusColor()}`} aria-hidden="true" />
                <span className="status-text">{getStatusMessage()}</span>
                {isChecking && <span className="status-checking">...</span>}
            </div>

            <div className="privacy-badge" aria-label="Privacy mode: Local only">
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>Local Only</span>
            </div>
        </div>
    );
}
