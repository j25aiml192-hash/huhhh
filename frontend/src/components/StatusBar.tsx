import React, { useEffect, useState } from 'react';
import { useConnectionStore } from '../stores/connectionStore';
import { api } from '../services/api';
import './StatusBar.css';

export function StatusBar(): React.ReactElement {
    const { backendHealth, isOnline, setBackendHealth, getStatusMessage } = useConnectionStore();
    const [isChecking, setIsChecking] = useState(false);

    useEffect(() => {
        const checkHealth = async (): Promise<void> => {
            if (!isOnline) {
                setBackendHealth('unavailable');
                return;
            }
            setIsChecking(true);
            try {
                const response = await api.checkReady();
                setBackendHealth(response.status === 'ready' ? 'ready' : 'loading');
            } catch {
                setBackendHealth('unavailable');
            } finally {
                setIsChecking(false);
            }
        };

        void checkHealth();
        const interval = setInterval(() => void checkHealth(), 30000);
        return () => clearInterval(interval);
    }, [isOnline, setBackendHealth]);

    const getStatusColor = (): string => {
        if (!isOnline) return 'status-offline';
        if (backendHealth === 'unavailable') return 'status-error';
        if (backendHealth === 'loading') return 'status-warning';
        return 'status-success';
    };

    return (
        <div className="status-bar" role="status">
            <div className="status-indicator">
                <span className={`status-dot ${getStatusColor()}`} />
                <span className="status-text">{getStatusMessage()}</span>
                {isChecking && <span className="status-checking">...</span>}
            </div>
            <div className="privacy-badge">🔒 Local Only</div>
        </div>
    );
}
