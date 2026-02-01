import { useState } from 'react';
import { motion } from 'motion/react';
import { Ear, MessageSquare, Brain, History as HistoryIcon, Shield } from 'lucide-react';

type Screen = 'home' | 'listen' | 'respond' | 'recall' | 'history';

interface HomeProps {
    onNavigate: (screen: Screen) => void;
}

// Audio Waveform Component - the only animated element
function AudioWaveform({ isActive }: { isActive: boolean }) {
    const bars = 24;

    return (
        <div className="flex items-center justify-center gap-[3px] h-12 px-4">
            {Array.from({ length: bars }).map((_, i) => (
                <motion.div
                    key={i}
                    className="w-[3px] rounded-full"
                    style={{ background: isActive ? '#0891b2' : '#cbd5e1' }}
                    animate={isActive ? {
                        height: [8, Math.random() * 32 + 12, 8],
                    } : { height: 8 }}
                    transition={{
                        duration: 0.4 + Math.random() * 0.3,
                        repeat: isActive ? Infinity : 0,
                        repeatType: 'reverse',
                        delay: i * 0.02
                    }}
                />
            ))}
        </div>
    );
}

export function Home({ onNavigate }: HomeProps) {
    const [isListening, setIsListening] = useState(false);

    return (
        <div className="min-h-screen flex flex-col px-5 py-6">
            {/* TOP HEADER */}
            <motion.header
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="flex items-center justify-between mb-6"
            >
                {/* Left: Greeting */}
                <div className="flex items-center gap-3">
                    <div
                        className="w-11 h-11 rounded-full flex items-center justify-center"
                        style={{ background: 'linear-gradient(135deg, #e0e7ff, #c7d2fe)' }}
                    >
                        <span className="text-lg font-semibold" style={{ color: '#4f46e5' }}>U</span>
                    </div>
                    <div>
                        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                            Hi User!
                        </h2>
                    </div>
                </div>

                {/* Right: Status Pill */}
                <div
                    className="flex items-center gap-2 px-3.5 py-2 rounded-full"
                    style={{
                        background: 'rgba(5, 150, 105, 0.08)',
                        border: '1px solid rgba(5, 150, 105, 0.15)'
                    }}
                >
                    <Shield className="w-4 h-4" style={{ color: '#059669' }} />
                    <span className="text-xs font-semibold" style={{ color: '#059669' }}>
                        Offline & Private
                    </span>
                </div>
            </motion.header>

            {/* CENTRAL BRAND AREA */}
            <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="flex flex-col items-center py-6 mb-4"
            >
                {/* ArthSetu Logo */}
                <div className="mb-3">
                    <svg width="80" height="56" viewBox="0 0 80 56" fill="none">
                        <path
                            d="M10 48 Q40 8, 70 48"
                            stroke="url(#brandGradient)"
                            strokeWidth="4"
                            strokeLinecap="round"
                            fill="none"
                        />
                        <path
                            d="M25 38 Q40 20, 55 38"
                            stroke="#0891b2"
                            strokeWidth="3"
                            strokeLinecap="round"
                            fill="none"
                        />
                        <path
                            d="M32 32 Q40 22, 48 32"
                            stroke="#14b8a6"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            fill="none"
                        />
                        <defs>
                            <linearGradient id="brandGradient" x1="10" y1="48" x2="70" y2="48">
                                <stop offset="0%" stopColor="#d97706" />
                                <stop offset="50%" stopColor="#0891b2" />
                                <stop offset="100%" stopColor="#7c3aed" />
                            </linearGradient>
                        </defs>
                    </svg>
                </div>

                {/* Brand Name */}
                <h1 className="text-2xl font-bold tracking-tight">
                    <span style={{ color: '#0891b2' }}>arth</span>
                    <span style={{ color: '#d97706' }}>setu</span>
                </h1>
            </motion.div>

            {/* PRIMARY ACTION CARD - LISTEN */}
            <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.15 }}
                className="card-lg p-5 mb-4"
                style={{
                    background: 'linear-gradient(145deg, #ecfeff, #f0fdfa)',
                    border: '1px solid rgba(8, 145, 178, 0.15)'
                }}
            >
                <div className="flex items-start gap-4 mb-4">
                    <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                        style={{
                            background: 'linear-gradient(135deg, #0891b2, #0d9488)',
                            boxShadow: '0 4px 12px rgba(8, 145, 178, 0.25)'
                        }}
                    >
                        <Ear className="w-7 h-7 text-white" strokeWidth={2} />
                    </div>

                    <div className="flex-1">
                        <h3 className="text-2xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                            Listen
                        </h3>
                        <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
                            Live captions
                        </p>
                        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
                            Real-time speech-to-text
                        </p>
                    </div>
                </div>

                {/* Audio Waveform Visualization */}
                <div
                    className="rounded-2xl py-3 mb-4"
                    style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                >
                    <AudioWaveform isActive={isListening} />
                </div>

                {/* Mic Button */}
                <motion.button
                    onClick={() => {
                        setIsListening(!isListening);
                        if (!isListening) {
                            setTimeout(() => onNavigate('listen'), 800);
                        }
                    }}
                    className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl transition-all"
                    style={{
                        background: isListening
                            ? 'linear-gradient(135deg, #059669, #10b981)'
                            : 'linear-gradient(135deg, #0891b2, #0d9488)',
                        boxShadow: '0 4px 16px rgba(8, 145, 178, 0.3)'
                    }}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    aria-label={isListening ? 'Stop listening' : 'Start listening'}
                >
                    <div
                        className="w-10 h-10 rounded-full flex items-center justify-center"
                        style={{ background: 'rgba(255, 255, 255, 0.2)' }}
                    >
                        <Ear className="w-5 h-5 text-white" strokeWidth={2} />
                    </div>
                    <span className="text-lg font-semibold text-white">
                        {isListening ? 'Listening...' : 'Tap to Start'}
                    </span>
                </motion.button>
            </motion.div>

            {/* SECONDARY ACTION CARDS */}
            <div className="grid grid-cols-2 gap-3 mb-6">
                {/* Respond Card */}
                <motion.button
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                    onClick={() => onNavigate('respond')}
                    className="card p-4 text-left transition-all"
                    style={{
                        background: 'linear-gradient(145deg, #faf5ff, #f5f3ff)'
                    }}
                    whileHover={{ scale: 1.02, boxShadow: 'var(--card-shadow-lg)' }}
                    whileTap={{ scale: 0.98 }}
                    aria-label="Smart response suggestions"
                >
                    <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center mb-3"
                        style={{
                            background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                            boxShadow: '0 3px 10px rgba(124, 58, 237, 0.2)'
                        }}
                    >
                        <MessageSquare className="w-6 h-6 text-white" strokeWidth={2} />
                    </div>
                    <h3 className="text-lg font-bold mb-0.5" style={{ color: 'var(--text-primary)' }}>
                        Respond
                    </h3>
                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        Smart suggestions
                    </p>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>
                        Assisted responses
                    </p>
                </motion.button>

                {/* Recall Card */}
                <motion.button
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.25 }}
                    onClick={() => onNavigate('recall')}
                    className="card p-4 text-left transition-all"
                    style={{
                        background: 'linear-gradient(145deg, #fffbeb, #fef3c7)'
                    }}
                    whileHover={{ scale: 1.02, boxShadow: 'var(--card-shadow-lg)' }}
                    whileTap={{ scale: 0.98 }}
                    aria-label="Memory and context recall"
                >
                    <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center mb-3"
                        style={{
                            background: 'linear-gradient(135deg, #d97706, #f59e0b)',
                            boxShadow: '0 3px 10px rgba(217, 119, 6, 0.2)'
                        }}
                    >
                        <Brain className="w-6 h-6 text-white" strokeWidth={2} />
                    </div>
                    <h3 className="text-lg font-bold mb-0.5" style={{ color: 'var(--text-primary)' }}>
                        Recall
                    </h3>
                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        Memory intelligence
                    </p>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>
                        Conversation context
                    </p>
                </motion.button>
            </div>

            {/* BOTTOM NAVIGATION */}
            <motion.nav
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
                className="mt-auto"
                role="navigation"
                aria-label="Main navigation"
            >
                <div
                    className="flex items-center justify-around rounded-2xl p-2"
                    style={{
                        background: 'var(--card-bg)',
                        boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.05), 0 2px 8px rgba(0, 0, 0, 0.04)',
                        border: '1px solid var(--card-border)'
                    }}
                >
                    {[
                        { id: 'listen', label: 'Listen', icon: Ear, gradient: 'linear-gradient(135deg, #0891b2, #0d9488)' },
                        { id: 'respond', label: 'Respond', icon: MessageSquare, gradient: 'linear-gradient(135deg, #7c3aed, #8b5cf6)' },
                        { id: 'recall', label: 'Recall', icon: Brain, gradient: 'linear-gradient(135deg, #d97706, #f59e0b)' },
                        { id: 'history', label: 'History', icon: HistoryIcon, gradient: 'linear-gradient(135deg, #059669, #10b981)' }
                    ].map((item, _index) => {
                        const Icon = item.icon;
                        const isCenter = item.id === 'listen';

                        return (
                            <button
                                key={item.id}
                                onClick={() => onNavigate(item.id as Screen)}
                                className="flex flex-col items-center gap-1.5 py-2.5 px-4 min-w-[68px] rounded-xl transition-all hover:bg-gray-50"
                                aria-label={item.label}
                            >
                                {isCenter ? (
                                    <div
                                        className="w-12 h-12 rounded-full flex items-center justify-center -mt-6 mb-1"
                                        style={{
                                            background: item.gradient,
                                            boxShadow: '0 4px 16px rgba(8, 145, 178, 0.35)'
                                        }}
                                    >
                                        <Icon className="w-6 h-6 text-white" strokeWidth={2} />
                                    </div>
                                ) : (
                                    <Icon className="w-6 h-6" strokeWidth={1.75} style={{ color: 'var(--text-tertiary)' }} />
                                )}
                                <span
                                    className="text-xs font-medium"
                                    style={{ color: isCenter ? 'var(--accent-primary)' : 'var(--text-tertiary)' }}
                                >
                                    {item.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </motion.nav>
        </div>
    );
}
