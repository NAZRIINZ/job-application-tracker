
import React, { useState, useEffect, useCallback } from 'react';
import { fetchNotifications, markAllNotificationsRead
} from './notificationService';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Notifications from './Notifications';
import {
    Bell, Home, LayoutDashboard, Briefcase, CalendarDays, CalendarCheck,
    User, Trash2, X, LogOut, Menu, AlertTriangle, CheckCircle
} from 'lucide-react';

// Navigation items
const NAV_ITEMS = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/jobs',      icon: Briefcase,       label: 'My Applications' },
    { to: '/interviews',icon: CalendarCheck,   label: 'Interviews' },
    { to: '/calendar',  icon: CalendarDays,    label: 'Calendar' },
];

const MOBILE_NAV_ITEMS = [
    { to: '/dashboard',  icon: Home,          label: 'Dashboard' },
    { to: '/jobs',       icon: Briefcase,     label: 'My Applications' },
    { to: '/interviews', icon: CalendarCheck, label: 'Interview' },
    { to: '/calendar',   icon: CalendarDays,  label: 'Calendar' },
];

const NAV_BOTTOM = [
    { to: '/profile', icon: User, label: 'Profile Settings' },
];

// Status Badge
// Status Badge
export function StatusBadge({ status }) {
    const map = {
        Wishlist: 'badge badge-wishlist',
        Applied: 'badge badge-applied',
        Interview: 'badge badge-interview',
        'Offer Received': 'badge badge-offer',
        Rejected: 'badge badge-rejected'
    };

    return (
        <span className={map[status] || 'badge badge-wishlist'}>
            {status === 'Wishlist' ? 'Saved Jobs' : status}
        </span>
    );
}

// Confirm Modal
export function ConfirmModal({
    isOpen,
    title,
    description,
    onConfirm,
    onCancel,
    loading
}) {
    if (!isOpen) return null;

    return (
        <div className="modal-overlay" onClick={onCancel}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-icon"><Trash2 size={28} color="#ef4444" /></div>

                <h3 className="modal-title">{title}</h3>
                <p className="modal-desc">{description}</p>

                <div className="modal-actions">
                    <button
                        className="btn btn-secondary"
                        onClick={onCancel}
                        disabled={loading}
                    >
                        Cancel
                    </button>

                    <button
                        className="btn btn-danger"
                        onClick={onConfirm}
                        disabled={loading}
                    >
                        {loading ? 'Deleting...' : 'Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// Loading Spinner
export function LoadingSpinner({ text = 'Loading...' }) {
    return (
        <div className="loading-container">
            <div className="spinner" />
            <p className="loading-text">{text}</p>
        </div>
    );
}

// Sidebar
function Sidebar({ isOpen, onClose }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const initials = user?.name
        ? user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
        : 'U';

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    return (
        <>
            <div
                className={`sidebar-overlay ${isOpen ? 'visible' : ''}`}
                onClick={onClose}
            />

            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-header">
                    <NavLink to="/dashboard" className="sidebar-logo" onClick={onClose}>
                        <span className="sidebar-logo-mark">
                            <Briefcase size={18} strokeWidth={2.2} />
                        </span>
                        <span>JobTracker</span>
                    </NavLink>

                    <button
                        className="sidebar-close"
                        onClick={onClose}
                        aria-label="Close navigation menu"
                    >
                        <X size={18} />
                    </button>
                </div>

                <nav className="sidebar-nav">
                    <p className="nav-section-title">Menu</p>

                    {NAV_ITEMS.map(item => {
                        const Icon = item.icon;
                        return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={({ isActive }) =>
                                `nav-link ${isActive ? 'active' : ''}`
                            }
                            onClick={onClose}
                        >
                            <span className="nav-icon"><Icon size={18} /></span>
                            <span>{item.label}</span>
                        </NavLink>
                        );
                    })}

                    <p className="nav-section-title">Account</p>

                    {NAV_BOTTOM.map(item => {
                        const Icon = item.icon;
                        return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={({ isActive }) =>
                                `nav-link ${isActive ? 'active' : ''}`
                            }
                            onClick={onClose}
                        >
                            <span className="nav-icon"><Icon size={18} /></span>
                            <span>{item.label}</span>
                        </NavLink>
                        );
                    })}
                </nav>

                <div className="sidebar-footer">
                    <div className="sidebar-user-info">
                        <div className="user-avatar">
                            {initials}
                        </div>

                        <div>
                            <div className="sidebar-user-name">
                                {user?.name}
                            </div>

                            <div className="sidebar-user-email">
                                {user?.email}
                            </div>
                        </div>
                    </div>

                    <button className="logout-btn" onClick={handleLogout}>
                        <LogOut size={16} />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>
        </>
    );
}




// Floating Mobile Bottom Navigation
function MobileBottomNav() {
    return (
        <div className="mobile-bottom-nav-wrapper">
            <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
                {MOBILE_NAV_ITEMS.map(item => {
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={({ isActive }) =>
                                `mobile-bottom-nav__item ${isActive ? 'active' : ''}`
                            }
                        >
                            <span className="mobile-bottom-nav__icon">
                                <Icon size={21} strokeWidth={1.9} />
                            </span>
                            <span className="mobile-bottom-nav__label">
                                {item.label}
                            </span>
                        </NavLink>
                    );
                })}
            </nav>
        </div>
    );
}

// Main Layout - No top navbar
export default function Layout({ children }) {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    return (
        <div className="app-layout">
            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <div className="main-content">

                {/* Mobile header with branding on top-left and menu button on top-right */}
                <header className="mobile-header">
                    <NavLink to="/dashboard" className="mobile-brand">
                        <span className="sidebar-logo-mark">
                            <Briefcase size={16} strokeWidth={2.2} />
                        </span>
                        <span className="mobile-brand-name">JobTracker</span>
                    </NavLink>

                    <button
                        type="button"
                        className="mobile-menu-button"
                        onClick={() => setSidebarOpen(true)}
                        aria-label="Open menu"
                    >
                        <Menu size={20} />
                    </button>
                </header>

                {/* Page content */}
                <main className="page-content">
                    {children}
                </main>

            </div>

            <MobileBottomNav />
        </div>
    );
}
