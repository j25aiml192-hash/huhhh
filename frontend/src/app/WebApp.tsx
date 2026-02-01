import { useState, useEffect } from 'react';
import { Home } from '@/app/components/Home';
import { Listen } from '@/app/components/Listen';
import { Respond } from '@/app/components/Respond';
import { Recall } from '@/app/components/Recall';
import { History } from '@/app/components/History';
import { Ear, MessageSquare, Brain, History as HistoryIcon, Home as HomeIcon, Moon, Sun } from 'lucide-react';

type Screen = 'home' | 'listen' | 'respond' | 'recall' | 'history';

export default function WebApp() {
    const [currentScreen, setCurrentScreen] = useState<Screen>('home');
    const [isDark, setIsDark] = useState<boolean>(false);

    // Load theme from localStorage on mount
    useEffect(() => {
        const savedTheme = localStorage.getItem('arthsetu_theme');
        if (savedTheme === 'dark') {
            setIsDark(true);
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, []);

    const handleToggleTheme = () => {
        setIsDark(prev => {
            const newValue = !prev;
            if (newValue) {
                document.documentElement.classList.add('dark');
                localStorage.setItem('arthsetu_theme', 'dark');
            } else {
                document.documentElement.classList.remove('dark');
                localStorage.setItem('arthsetu_theme', 'light');
            }
            return newValue;
        });
    };

    const navItems = [
        { id: 'home', label: 'Home', icon: HomeIcon },
        { id: 'listen', label: 'Listen', icon: Ear },
        { id: 'respond', label: 'Respond', icon: MessageSquare },
        { id: 'recall', label: 'Recall', icon: Brain },
        { id: 'history', label: 'History', icon: HistoryIcon }
    ];

    const renderScreen = () => {
        switch (currentScreen) {
            case 'home':
                return <Home onNavigate={setCurrentScreen} />;
            case 'listen':
                return <Listen />;
            case 'respond':
                return <Respond />;
            case 'recall':
                return <Recall />;
            case 'history':
                return <History />;
            default:
                return <Home onNavigate={setCurrentScreen} />;
        }
    };

    return (
        <div className="min-h-screen" style={{ background: 'var(--bg-base)' }}>
            {/* Sidebar Navigation */}
            <aside
                className="fixed left-0 top-0 bottom-0 w-72 flex flex-col"
                style={{
                    background: 'var(--bg-elevated)',
                    borderRight: '1px solid var(--card-border)'
                }}
            >
                {/* Logo/Header */}
                <div className="p-6" style={{ borderBottom: '1px solid var(--card-border)' }}>
                    <div className="flex items-center justify-between mb-3">
                        <div
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full"
                            style={{
                                background: 'rgba(5, 150, 105, 0.08)',
                                border: '1px solid rgba(5, 150, 105, 0.15)'
                            }}
                        >
                            <div className="relative">
                                <div className="w-1.5 h-1.5 rounded-full" style={{ background: '#059669' }} />
                            </div>
                            <span className="text-xs font-medium" style={{ color: '#059669' }}>Offline & Private</span>
                        </div>
                        {/* Theme Toggle */}
                        <button
                            onClick={handleToggleTheme}
                            className="w-8 h-8 rounded-full flex items-center justify-center transition-all"
                            style={{ background: 'var(--bg-subtle)' }}
                            aria-label="Toggle theme"
                        >
                            {isDark
                                ? <Sun className="w-4 h-4" style={{ color: 'var(--accent-peach)' }} />
                                : <Moon className="w-4 h-4" style={{ color: 'var(--accent-indigo)' }} />
                            }
                        </button>
                    </div>
                    <h1 className="text-2xl font-bold mb-1 tracking-tight" style={{ color: 'var(--text-primary)' }}>
                        ArthSetu
                    </h1>
                    <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
                        Your voice in every conversation
                    </p>
                </div>

                {/* Navigation Items */}
                <nav className="flex-1 p-4 space-y-2">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentScreen === item.id;

                        return (
                            <button
                                key={item.id}
                                onClick={() => setCurrentScreen(item.id as Screen)}
                                className={`relative w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-200`}
                                style={{
                                    background: isActive ? 'var(--accent-primary-soft)' : 'transparent',
                                    border: isActive ? '1px solid var(--accent-primary-soft)' : '1px solid transparent'
                                }}
                                aria-label={`Navigate to ${item.label}`}
                                aria-current={isActive ? 'page' : undefined}
                            >
                                {/* Left accent strip for active item */}
                                {isActive && (
                                    <div
                                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full"
                                        style={{ background: 'var(--accent-primary)' }}
                                    />
                                )}

                                <Icon
                                    className="w-5 h-5 relative z-10"
                                    strokeWidth={2}
                                    style={{ color: isActive ? 'var(--accent-primary)' : 'var(--text-tertiary)' }}
                                />
                                <span
                                    className="font-medium relative z-10 transition-colors"
                                    style={{ color: isActive ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
                                >
                                    {item.label}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                {/* Footer */}
                <div className="p-6" style={{ borderTop: '1px solid var(--card-border)' }}>
                    <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                        Offline • Private • Accessible
                    </p>
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="ml-72 min-h-screen">
                <div className="max-w-5xl mx-auto">
                    {renderScreen()}
                </div>
            </main>
        </div>
    );
}
