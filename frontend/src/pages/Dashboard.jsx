import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner, StatusBadge } from '../components/Layout'
import JobProgress from '../components/JobProgress'
import Notifications from '../components/Notifications'
import API_URL from '../api'
import './Dashboard.css'
import { fetchNotifications, markAllNotificationsRead } from '../components/notificationService'
import { formatInterviewDate, formatInterviewTime } from '../utils/interviewFormUtils'
import {
    CalendarDays,
    CalendarPlus,
    BriefcaseBusiness,
    Users,
    Clock,
    Bell,
    X,
    Plus,
    ArrowRight,
    Trophy,
    XCircle,
    Send,
    BellRing,
    Briefcase,
} from 'lucide-react'

// ------------------------------------------------------------
// Date helpers
// ------------------------------------------------------------

function toDateKey(value) {
    if (!value) return ''

    // Preserve YYYY-MM-DD dates without timezone conversion.
    const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/)
    if (match) return match[1]

    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
}

function parseDate(key) {
    const [year, month, day] = key.split('-').map(Number)
    return new Date(year, month - 1, day)
}

function formatDate(key) {
    if (!key) return '—'

    return parseDate(key).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    })
}

function formatMonth(date) {
    return date.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
    })
}

function getGreeting() {
    const hour = new Date().getHours()
    if (hour < 12) return 'morning'
    if (hour < 17) return 'afternoon'
    return 'evening'
}

function getList(response) {
    if (Array.isArray(response)) return response
    if (Array.isArray(response?.data)) return response.data
    if (Array.isArray(response?.data?.jobs)) return response.data.jobs
    if (Array.isArray(response?.data?.interviews)) return response.data.interviews
    if (Array.isArray(response?.jobs)) return response.jobs
    if (Array.isArray(response?.interviews)) return response.interviews
    return []
}

function getTime(value) {
    if (!value) return ''
    return String(value).slice(0, 5)
}

// ------------------------------------------------------------
// Dashboard
// ------------------------------------------------------------

export default function Dashboard() {
    const { getAuthHeaders, user } = useAuth()

    const [stats, setStats] = useState(null)
    const [jobs, setJobs] = useState([])
    const [interviews, setInterviews] = useState([])
    const [loading, setLoading] = useState(true)
    const [calendarLoading, setCalendarLoading] = useState(true)
    const [error, setError] = useState('')
    // Notification states
    const [showNotificationPanel, setShowNotificationPanel] = useState(false)
    const [unreadCount, setUnreadCount] = useState(0)


    // ----------------------------------------------------------
    // Notification functionality
    // ----------------------------------------------------------

    // Fetch unread notification count
    const loadUnreadCount = useCallback(async () => {
        try {
            const notifications = await fetchNotifications()

            const count = notifications.filter(
                notification => !notification.read
            ).length

            setUnreadCount(count)
        } catch (error) {
            console.error('Notification count error:', error)
        }
    }, [])

    // Load unread count and refresh every 30 seconds
    useEffect(() => {
        loadUnreadCount()

        const interval = setInterval(() => {
            loadUnreadCount()
        }, 30000)

        return () => clearInterval(interval)
    }, [loadUnreadCount])

    // Handle notification bell click
    const handleNotificationClick = async () => {
        // Close dropdown if already open
        if (showNotificationPanel) {
            setShowNotificationPanel(false)
            return
        }

        // Open dropdown
        setShowNotificationPanel(true)

        try {
            // Mark all notifications as read
            const success = await markAllNotificationsRead()

            if (success) {
                setUnreadCount(0)
            } else {
                loadUnreadCount()
            }
        } catch (error) {
            console.error(
                'Unable to mark notifications as read:',
                error
            )

            loadUnreadCount()
        }
    }

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (
                notificationRef.current &&
                !notificationRef.current.contains(event.target)
            ) {
                setShowNotificationPanel(false)
            }
        }

        document.addEventListener('mousedown', handleOutsideClick)

        return () => {
            document.removeEventListener(
                'mousedown',
                handleOutsideClick
            )
        }
    }, [])

    // Reference for detecting clicks outside the notification dropdown
    const notificationRef = useRef(null)
    // ----- Period toggle and counts -----
  const [period, setPeriod] = useState('Day'); // Day | Week | Month
  const [periodStats, setPeriodStats] = useState({ total: 0, new: 0 });

  // Compute stats whenever jobs or period changes
  useEffect(() => {
    if (!jobs.length) {
      setPeriodStats({ total: 0, new: 0 });
      return;
    }
    const now = new Date();
    const sameDay = (d1, d2) =>
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate();

    if (period === 'Day') {
      const todayJobs = jobs.filter(j => sameDay(new Date(j.application_date || j.created_at), now));
      setPeriodStats({
        total: todayJobs.length,
        new: todayJobs.filter(j => !j.read).length,
      });
      return;
    }
    if (period === 'Week') {
      const start = new Date(now);
      const day = start.getDay(); // 0=Sun
      const diff = (day + 6) % 7; // days since Monday
      start.setDate(start.getDate() - diff);
      start.setHours(0,0,0,0);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      end.setHours(23,59,59,999);
      const weekJobs = jobs.filter(j => {
        const d = new Date(j.application_date || j.created_at);
        return d >= start && d <= end;
      });
      setPeriodStats({
        total: weekJobs.length,
        new: weekJobs.filter(j => !j.read).length,
      });
      return;
    }
    if (period === 'Month') {
      const month = now.getMonth();
      const year = now.getFullYear();
      const monthJobs = jobs.filter(j => {
        const d = new Date(j.application_date || j.created_at);
        return d.getMonth() === month && d.getFullYear() === year;
      });
      setPeriodStats({
        total: monthJobs.length,
        new: monthJobs.filter(j => !j.read).length,
      });
    }
  }, [jobs, period]);

    const applicationTargets = {
        daily: 3,
        weekly: 10,
        monthly: 20
    };


    // ----- Calculate Daily, Weekly and Monthly Applications -----

    const applicationCounts = useMemo(() => {

        const todayKey = toDateKey(new Date());
        const currentMonth = todayKey.slice(0, 7);

        // Get Monday of current week
        const weekStart = parseDate(todayKey);
        const day = weekStart.getDay();

        weekStart.setDate(
            weekStart.getDate() - ((day + 6) % 7)
        );

        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);

        const weekStartKey = toDateKey(weekStart);
        const weekEndKey = toDateKey(weekEnd);

        // Get actual application dates
        const applicationDates = jobs
            .filter(job =>
                String(job.status || '').toLowerCase() !== 'wishlist'
                && job.application_date
            )
            .map(job => toDateKey(job.application_date))
            .filter(Boolean);

        return {
            daily: applicationDates.filter(
                date => date === todayKey
            ).length,

            weekly: applicationDates.filter(
                date => date >= weekStartKey && date <= weekEndKey
            ).length,

            monthly: applicationDates.filter(
                date => date.startsWith(currentMonth)
            ).length
        };

    }, [jobs]);

    const [activeFilter, setActiveFilter] = useState('all')
    const [calendarView, setCalendarView] = useState('month')
    const [currentMonth, setCurrentMonth] = useState(() => {
        const today = new Date()
        return new Date(today.getFullYear(), today.getMonth(), 1)
    })
    const [selectedDate, setSelectedDate] = useState(toDateKey(new Date()))
    const [selectedEvent, setSelectedEvent] = useState(null)

    // ----------------------------------------------------------
    // Fetch dashboard statistics, jobs and interviews
    // ----------------------------------------------------------

    useEffect(() => {
        let mounted = true

        async function fetchDashboardData() {
            setLoading(true)
            setCalendarLoading(true)

            const headers = getAuthHeaders()

            const requests = await Promise.allSettled([
                fetch(`${API_URL}/api/jobs/stats`, { headers }),
                fetch(`${API_URL}/api/jobs?limit=100`, { headers }),
                fetch(`${API_URL}/api/interviews`, { headers }),
            ])

            if (!mounted) return

            // Statistics
            if (requests[0].status === 'fulfilled') {
                try {
                    const response = requests[0].value
                    const data = await response.json()

                    if (response.ok && data.success) {
                        setStats(data.data)
                    } else {
                        setError(data.message || 'Unable to load dashboard statistics.')
                    }
                } catch {
                    setError('Unable to read dashboard statistics.')
                }
            } else {
                setError('Cannot connect to the dashboard API.')
            }

            // Jobs
            if (requests[1].status === 'fulfilled') {
                try {
                    const response = requests[1].value
                    const data = await response.json()

                    if (response.ok) {
                        setJobs(getList(data))
                    } else {
                        console.error('Jobs API error:', data.message)
                    }
                } catch (err) {
                    console.error('Unable to load jobs:', err)
                }
            }

            // Interviews
            if (requests[2].status === 'fulfilled') {
                try {
                    const response = requests[2].value
                    const data = await response.json()

                    if (response.ok) {
                        setInterviews(getList(data))
                    } else {
                        console.error('Interviews API error:', data.message)
                    }
                } catch (err) {
                    console.error('Unable to load interviews:', err)
                }
            }

            if (mounted) {
                setLoading(false)
                setCalendarLoading(false)
            }
        }

        fetchDashboardData()

        return () => {
            mounted = false
        }
    }, [])

    // ----------------------------------------------------------
    // Build all calendar events
    // ----------------------------------------------------------

    const events = useMemo(() => {
        const result = []

        jobs.forEach(job => {
            const status = String(job.status || '').toLowerCase()
            const company = job.company_name || 'Company'
            const title = job.job_title || 'Job application'

            // Wishlist event
            if (status === 'wishlist') {
                const date = toDateKey(job.created_at || job.application_date)

                if (date) {
                    result.push({
                        id: `wishlist-${job.id}`,
                        jobId: job.id,
                        date,
                        type: 'wishlist',
                        title: company,
                        subtitle: title,
                        label: `${company} (Wishlist)`,
                        url: `/jobs/${job.id}/edit`,
                    })
                }
            } else {
                // Application event
                const date = toDateKey(job.application_date)

                if (date) {
                    result.push({
                        id: `job-${job.id}`,
                        jobId: job.id,
                        date,
                        type: 'application',
                        title: company,
                        subtitle: title,
                        label: `${company} (Applied)`,
                        status: job.status,
                        url: `/jobs/${job.id}/edit`,
                    })
                }
            }

            // Follow-up event
            const followUpDate = toDateKey(job.follow_up_date)

            if (followUpDate) {
                result.push({
                    id: `followup-${job.id}`,
                    jobId: job.id,
                    date: followUpDate,
                    type: 'followup',
                    title: company,
                    subtitle: `Follow-up for ${title}`,
                    label: `${company} (Follow-up)`,
                    url: `/jobs/${job.id}/edit`,
                })
            }
        })

        // Interview events
        interviews.forEach(interview => {
            const date = toDateKey(interview.interview_date)

            if (!date) return

            result.push({
                id: `interview-${interview.id}`,
                interviewId: interview.id,
                jobId: interview.job_id,
                date,
                type: 'interview',
                title: interview.company_name || 'Interview',
                subtitle: interview.job_title || interview.interview_type || 'Interview',
                time: getTime(interview.interview_time),
                notes: interview.notes || '',
                label: `${interview.company_name || 'Interview'} (Interview)`,
                url: '/interviews',
            })
        })

        return result.sort((a, b) => {
            return a.date.localeCompare(b.date) ||
                (a.time || '').localeCompare(b.time || '')
        })
    }, [jobs, interviews])

    // ----------------------------------------------------------
    // Filter events
    // ----------------------------------------------------------

    const filteredEvents = useMemo(() => {
        if (activeFilter === 'all') return events

        return events.filter(event => event.type === activeFilter)
    }, [events, activeFilter]);




    // Refresh upcoming events every minute
    const [currentTime, setCurrentTime] = useState(() => new Date());

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 60000);

        return () => clearInterval(timer);
    }, []);

    // Show only the next 3 upcoming interviews and follow-ups
    const upcomingEvents = useMemo(() => {
        const now = currentTime;

        return events
            .filter(event => {
                if (
                    event.type !== 'interview' &&
                    event.type !== 'followup'
                ) {
                    return false;
                }

                const eventDateTime = new Date(
                    `${event.date}T${event.time || '23:59:59'}`
                );

                return eventDateTime > now;
            })
            .sort((a, b) => {
                const dateA = new Date(
                    `${a.date}T${a.time || '23:59:59'}`
                );
                const dateB = new Date(
                    `${b.date}T${b.time || '23:59:59'}`
                );

                return dateA - dateB;
            })
            .slice(0, 3);
    }, [events, currentTime]);

    const recentJobs = useMemo(() => {
        return [...jobs]
            .sort((a, b) => {
                const dateA = new Date(a.created_at || a.application_date || 0).getTime();
                const dateB = new Date(b.created_at || b.application_date || 0).getTime();
                return dateB - dateA;
            })
            .slice(0, 5);
    }, [jobs]);

    const upcomingInterviews = useMemo(() => {
        const todayKey = toDateKey(currentTime);
        return [...interviews]
            .filter(item => {
                const key = toDateKey(item.interview_date);
                const result = String(item.result || 'Scheduled').toLowerCase();
                return key && key >= todayKey && result !== 'cancelled';
            })
            .sort((a, b) => {
                const keyA = `${toDateKey(a.interview_date)}T${a.interview_time || '23:59'}`;
                const keyB = `${toDateKey(b.interview_date)}T${b.interview_time || '23:59'}`;
                return keyA.localeCompare(keyB);
            })
            .slice(0, 3);
    }, [interviews, currentTime]);

    const followUpReminders = useMemo(() => {
        const todayKey = toDateKey(currentTime);
        return jobs
            .filter(job => Boolean(toDateKey(job.follow_up_date)))
            .map(job => {
                const dateKey = toDateKey(job.follow_up_date);
                return {
                    ...job,
                    followUpKey: dateKey,
                    isOverdue: dateKey < todayKey,
                    isToday: dateKey === todayKey,
                };
            })
            .sort((a, b) => a.followUpKey.localeCompare(b.followUpKey))
            .slice(0, 4);
    }, [jobs, currentTime]);

    const selectedDateEvents = filteredEvents.filter(
        event => event.date === selectedDate
    )

    // ----------------------------------------------------------
    // Calendar navigation
    // ----------------------------------------------------------

    function changeMonth(direction) {
        setCurrentMonth(previous => {
            return new Date(
                previous.getFullYear(),
                previous.getMonth() + direction,
                1
            )
        })
    }

    function goToday() {
        const today = new Date()
        setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1))
        setSelectedDate(toDateKey(today))
        setSelectedEvent(null)
    }

    function selectDate(dateKey) {
        setSelectedDate(dateKey)
        setSelectedEvent(null)
    }

    function selectFilter(filter) {
        setActiveFilter(filter)
        setSelectedEvent(null)
    }

    // ----------------------------------------------------------
    // Generate calendar days
    // ----------------------------------------------------------

    const calendarDays = useMemo(() => {
        const firstDay = new Date(
            currentMonth.getFullYear(),
            currentMonth.getMonth(),
            1
        )

        const start = new Date(firstDay)
        start.setDate(firstDay.getDate() - firstDay.getDay())

        const count = calendarView === 'month' ? 42 : 7

        if (calendarView === 'week') {
            const selected = parseDate(selectedDate)
            start.setDate(selected.getDate() - selected.getDay())
        }

        return Array.from({ length: count }, (_, index) => {
            const date = new Date(start)
            date.setDate(start.getDate() + index)

            const key = toDateKey(date)

            return {
                key,
                date,
                isCurrentMonth: date.getMonth() === currentMonth.getMonth(),
                isToday: key === toDateKey(new Date()),
                events: filteredEvents.filter(event => event.date === key),
            }
        })
    }, [currentMonth, calendarView, selectedDate, filteredEvents])

    // ----------------------------------------------------------
    // Statistics
    // ----------------------------------------------------------

    const statCards = [
        {
            label: 'Total Applied',
            value: stats?.total || 0,
            color: 'purple',
            icon: BriefcaseBusiness,
        },
        {
            label: 'In Progress',
            value: stats?.applied || 0,
            color: 'blue',
            icon: Send,
        },
        {
            label: 'Interviews',
            value: stats?.interviews || 0,
            color: 'cyan',
            icon: Users,
        },
        {
            label: 'Offers Received',
            value: stats?.offers || 0,
            color: 'green',
            icon: Trophy,
        },
        {
            label: 'Rejected',
            value: stats?.rejected || 0,
            color: 'red',
            icon: XCircle,
        },
        {
            label: 'Follow-ups Due',
            value: stats?.upcoming_followups || 0,
            color: 'orange',
            icon: Clock,
        },
    ]


    if (loading) {
        return <LoadingSpinner text="Loading dashboard..." />
    }

    const filters = [
        { id: 'all', label: 'All Events', icon: 'calendar-days' },
        { id: 'application', label: 'Job Applications', icon: 'briefcase-business' },
        { id: 'interview', label: 'Interviews', icon: 'users' },
        { id: 'followup', label: 'Follow-ups', icon: 'clock' },
        { id: 'wishlist', label: 'Wishlist', icon: 'heart' },
    ]

    return (
        <div className="jd-dashboard">

           
            {/* Header */}
            <div className="jd-page-header">
                <div>
                    <h1>Dashboard</h1>
                    <p>Here's your job search overview</p>
                </div>

                <div className="jd-header-actions">
                    <div className="jd-quick-actions" aria-label="Quick actions">
                        <Link to="/jobs/new" className="btn btn-primary btn-sm">
                            <Plus size={15} />
                            <span>Add Application</span>
                        </Link>
                        <Link to="/interviews" className="btn btn-secondary btn-sm">
                            <CalendarPlus size={15} />
                            <span>Schedule Interview</span>
                        </Link>
                    </div>

                    <div className="jd-notification-top" ref={notificationRef}>
                    <button
                        type="button"
                        className="jd-notification-bell"
                        onClick={handleNotificationClick}
                        aria-label="Notifications"
                        aria-expanded={showNotificationPanel}
                    >
                        <Bell size={21} />

                        {unreadCount > 0 && (
                            <span className="jd-notification-badge">
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                        )}
                    </button>

                    {showNotificationPanel && (
                        <div className="jd-notification-dropdown" role="region" aria-label="Notifications panel">

                            <div className="jd-notification-dropdown-header">
                                <h3>Notifications</h3>

                                <button
                                    type="button"
                                    onClick={() => setShowNotificationPanel(false)}
                                    aria-label="Close notifications"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <Notifications
                                showAll={true}
                                embedded={true}
                            />

                        </div>
                    )}
                    </div>
                </div>

            </div>

            {error && (
                <div className="jd-warning">
                    {error} Your calendar can still display available records.
                </div>
            )}

            {/* Statistics + Calendar Summary */}
            <div className="jd-stats-calendar-grid">
                {/* Left: Statistics (2 columns x 3 rows) */}
                <div className="jd-stats-grid">
                    {statCards.map(card => {
                        const Icon = card.icon;
                        return (
                            <div
                                className={`jd-stat-card ${card.color}`}
                                key={card.label}
                            >
                                <div className="jd-stat-row">
                                    <div className="jd-stat-info">
                                        <p>{card.label}</p>
                                        <strong>{card.value}</strong>
                                    </div>
                                    <span className={`jd-stat-icon ${card.color}`} aria-hidden="true">
                                        <Icon size={20} />
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Right: Calendar Summary */}
                <div className="jd-calendar-summary-card">
                    <div className="jd-summary-header">
                        <div className="jd-summary-title">
                            <CalendarDays size={20} /> Calendar Summary
                        </div>
                        <Link to="/calendar" className="jd-view-calendar">View Calendar →</Link>
                    </div>
                    <div className="jd-summary-label">Upcoming Events</div>
                    <hr className="jd-summary-divider" />

                    <div className="jd-upcoming-events">
                        {upcomingEvents.length === 0 ? (
                            <div className="jd-no-events">
                                No upcoming interviews or follow-ups scheduled.
                            </div>
                        ) : (
                            upcomingEvents.map(event => (
                                <Link
                                    key={event.id}
                                    to={event.url}
                                    className="jd-upcoming-item jd-upcoming-link"
                                >
                                    <span className={`jd-upcoming-dot ${event.type}`} />

                                    <div className="jd-upcoming-main">
                                        <span className="jd-upcoming-type">
                                            {event.title}
                                        </span>
                                        <small className="jd-upcoming-sub">
                                            {event.type === 'interview' ? 'Interview' : 'Follow-up'} · {event.subtitle}
                                        </small>
                                    </div>

                                    <span className="jd-upcoming-date">
                                        {formatDate(event.date)}
                                    </span>
                                </Link>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Recent Applications + Interviews & Follow-up Reminders */}
            <div className="jd-overview-grid">
                {/* Recent Job Applications */}
                <section className="jd-overview-card" aria-labelledby="recent-apps-heading">
                    <div className="jd-overview-header">
                        <div className="jd-overview-title-group">
                            <span className="jd-overview-icon" aria-hidden="true">
                                <Briefcase size={18} />
                            </span>
                            <div>
                                <h2 id="recent-apps-heading">Recent Applications</h2>
                                <p>Your latest tracked job submissions</p>
                            </div>
                        </div>
                        <Link to="/jobs" className="jd-view-all-link">
                            <span>View All</span>
                            <ArrowRight size={14} />
                        </Link>
                    </div>

                    {recentJobs.length === 0 ? (
                        <div className="jd-overview-empty">
                            <p>No job applications yet.</p>
                            <Link to="/jobs/new" className="btn btn-primary btn-sm">
                                <Plus size={14} />
                                <span>Add First Application</span>
                            </Link>
                        </div>
                    ) : (
                        <div className="jd-recent-list">
                            {recentJobs.map(job => (
                                <Link
                                    key={job.id}
                                    to={`/jobs/${job.id}/edit`}
                                    className="jd-recent-item"
                                >
                                    <div className="jd-recent-avatar" aria-hidden="true">
                                        {(job.company_name || 'CO').slice(0, 2).toUpperCase()}
                                    </div>
                                    <div className="jd-recent-info">
                                        <strong>{job.job_title || 'Untitled Role'}</strong>
                                        <span>
                                            {job.company_name || 'Company'} · {formatDate(toDateKey(job.application_date || job.created_at))}
                                        </span>
                                    </div>
                                    <StatusBadge status={job.status} />
                                </Link>
                            ))}
                        </div>
                    )}
                </section>

                {/* Interview Summaries & Follow-up Reminders */}
                <div className="jd-overview-side-stack">
                    <section className="jd-overview-card" aria-labelledby="interview-summary-heading">
                        <div className="jd-overview-header">
                            <div className="jd-overview-title-group">
                                <span className="jd-overview-icon cyan" aria-hidden="true">
                                    <Users size={18} />
                                </span>
                                <div>
                                    <h2 id="interview-summary-heading">Upcoming Interviews</h2>
                                    <p>Next scheduled rounds</p>
                                </div>
                            </div>
                            <Link to="/interviews" className="jd-view-all-link">
                                <span>Manage</span>
                                <ArrowRight size={14} />
                            </Link>
                        </div>

                        {upcomingInterviews.length === 0 ? (
                            <div className="jd-overview-empty compact">
                                <p>No upcoming interviews scheduled.</p>
                                <Link to="/interviews" className="btn btn-secondary btn-sm">
                                    Schedule Interview
                                </Link>
                            </div>
                        ) : (
                            <div className="jd-summary-stack">
                                {upcomingInterviews.map(interview => (
                                    <Link
                                        key={interview.id}
                                        to="/interviews"
                                        className="jd-summary-row"
                                    >
                                        <div className="jd-summary-row-main">
                                            <strong>{interview.company_name || 'Company'}</strong>
                                            <span>
                                                {interview.job_title || 'Role'} · {interview.interview_type || 'Interview'}
                                            </span>
                                        </div>
                                        <div className="jd-summary-row-meta">
                                            <span className="jd-summary-date">
                                                {formatInterviewDate(interview.interview_date)}
                                            </span>
                                            {interview.interview_time && (
                                                <small>{formatInterviewTime(interview.interview_time)}</small>
                                            )}
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="jd-overview-card" aria-labelledby="followup-reminders-heading">
                        <div className="jd-overview-header">
                            <div className="jd-overview-title-group">
                                <span className="jd-overview-icon orange" aria-hidden="true">
                                    <BellRing size={18} />
                                </span>
                                <div>
                                    <h2 id="followup-reminders-heading">Follow-up Reminders</h2>
                                    <p>Applications needing a check-in</p>
                                </div>
                            </div>
                            <Link to="/calendar" className="jd-view-all-link">
                                <span>Calendar</span>
                                <ArrowRight size={14} />
                            </Link>
                        </div>

                        {followUpReminders.length === 0 ? (
                            <div className="jd-overview-empty compact">
                                <p>No follow-up dates set.</p>
                            </div>
                        ) : (
                            <div className="jd-summary-stack">
                                {followUpReminders.map(job => (
                                    <Link
                                        key={job.id}
                                        to={`/jobs/${job.id}/edit`}
                                        className="jd-summary-row"
                                    >
                                        <div className="jd-summary-row-main">
                                            <strong>{job.company_name || 'Company'}</strong>
                                            <span>{job.job_title || 'Role'}</span>
                                        </div>
                                        <div className="jd-summary-row-meta">
                                            <span className={`jd-followup-badge ${job.isOverdue ? 'overdue' : job.isToday ? 'today' : ''}`}>
                                                {job.isOverdue ? 'Overdue' : job.isToday ? 'Today' : formatDate(job.followUpKey)}
                                            </span>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>

            {/* Job Search Progress + Notifications Row */}
            <div className="jd-dashboard-widgets-row">

                {/* Left: Job Search Progress */}
                <div className="jd-widget-progress">
                   
                    <JobProgress
                        counts={applicationCounts}
                        targets={applicationTargets}
                    />
                </div>

                {/* Right: Notifications */}
                <div className="jd-widget-notifications">
                    <Notifications
                        showAll={true}
                        maxItems={3}
                    />
                </div>

            </div>
        </div>
    );
}
// Calendar event details
// ------------------------------------------------------------

function EventDetails({ event }) {
    const typeLabel = {
        application: 'Applied',
        interview: 'Interview',
        followup: 'Follow-up',
        wishlist: 'Wishlist',
    }

    return (
        <div className={`jd-detail-item ${event.type}`}>


            <div className="jd-detail-content">
                <div className="jd-detail-title-row">
                    <strong>{event.title}</strong>
                    <span className={`jd-type-badge ${event.type}`}>
                        {typeLabel[event.type]}
                    </span>
                </div>

                <p>{event.subtitle}</p>

                {event.time && <p>Time: {event.time}</p>}
                {event.notes && <p>{event.notes}</p>}

                <Link to={event.url}>
                    View Details →
                </Link>
            </div>
        </div>
    )
}

/* =========================================================
   Professional Job Tracker Dashboard
   ========================================================= */
