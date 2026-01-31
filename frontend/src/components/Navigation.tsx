import React from 'react';
import { NavLink } from 'react-router-dom';
import './Navigation.css';

interface NavItem {
    to: string;
    label: string;
    icon: React.ReactNode;
}

const navItems: NavItem[] = [
    { to: '/', label: 'Home', icon: <span>🏠</span> },
    { to: '/captions', label: 'Captions', icon: <span>💬</span> },
    { to: '/suggestions', label: 'Suggest', icon: <span>💡</span> },
    { to: '/history', label: 'History', icon: <span>📋</span> },
    { to: '/memory', label: 'Memory', icon: <span>🧠</span> },
];

export function Navigation(): React.ReactElement {
    return (
        <nav className="bottom-nav">
            {navItems.map((item) => (
                <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}
                >
                    <span className="nav-icon">{item.icon}</span>
                    <span className="nav-label">{item.label}</span>
                </NavLink>
            ))}
        </nav>
    );
}
