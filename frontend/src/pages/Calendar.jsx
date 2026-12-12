// ============================================================
// Calendar.jsx - Dedicated calendar page
// ============================================================
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/Layout';
import CalendarEventModal from '../components/CalendarEventModal';
import API_URL from '../api';
import './Dashboard.css'; // reuse styles
import {
  CalendarDays,
  BriefcaseBusiness,
  Users,
  Clock,
  Heart,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  X,
  Eye,
  ChevronRight,
  ChevronDown,
  Filter,
} from 'lucide-react';

const STATUS_OPTIONS = [
    { value: 'Wishlist', label: 'Saved Jobs' },
    { value: 'Applied', label: 'Applied' },
    { value: 'Interview', label: 'Interview' },
    { value: 'Offer Received', label: 'Offer Received' },
    { value: 'Rejected', label: 'Rejected' }
];
export default function CalendarPage() {
  const { getAuthHeaders } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusSavingId, setStatusSavingId] = useState(null);
  const [statusError, setStatusError] = useState({});
  const [activeFilter, setActiveFilter] = useState('all');
  const [calendarView, setCalendarView] = useState('month');
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const initialDateParam = searchParams.get('date');
  const [selectedDate, setSelectedDate] = useState(() =>
    initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)
      ? initialDateParam
      : toDateKey(new Date())
  );

  useEffect(() => {
    if (initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)) {
      setSelectedDate(initialDateParam);
      const [y, m] = initialDateParam.split('-').map(Number);
      if (y && m) {
        setCurrentMonth(new Date(y, m - 1, 1));
      }
    }
  }, [initialDateParam]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [modalInitialMode, setModalInitialMode] = useState('details');
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const inFlightActionRef = useRef(false);
  const detailsCardRef = useRef(null);

  const showToast = useCallback((type, message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);
  

  // Helper date functions (same as Dashboard)
  function toDateKey(value) {
    if (!value) return '';
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) return '';
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, '0');
      const day = String(value.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    const str = String(value).trim();
    const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const date = new Date(str);
    if (Number.isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  function parseDate(key) {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  function formatDate(key) {
    if (!key) return '—';
    return parseDate(key).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  function formatMonth(date) {
    return date.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }
  function getList(response) {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.data?.jobs)) return response.data.jobs;
    if (Array.isArray(response?.data?.interviews)) return response.data.interviews;
    if (Array.isArray(response?.jobs)) return response.jobs;
    if (Array.isArray(response?.interviews)) return response.interviews;
    return [];
  }
  function getTime(value) {
    if (!value) return '';
    return String(value).slice(0, 5);
  }

  const refreshCalendarData = useCallback(async ({ initial = false } = {}) => {
    if (initial) {
      setLoading(true);
      setCalendarLoading(true);
    }
    const headers = getAuthHeaders();
    const requests = await Promise.allSettled([
      fetch(`${API_URL}/api/jobs/stats`, { headers }),
      fetch(`${API_URL}/api/jobs?limit=100`, { headers }),
      fetch(`${API_URL}/api/interviews`, { headers }),
    ]);

    if (requests[0].status === 'fulfilled') {
      try {
        const resp = requests[0].value;
        const data = await resp.json();
        if (resp.ok && data.success) {
          setStats(data.data);
          setError('');
        } else if (initial) {
          setError(data.message || 'Unable to load dashboard statistics.');
        }
      } catch {
        if (initial) setError('Unable to read dashboard statistics.');
      }
    }
    if (requests[1].status === 'fulfilled') {
      try {
        const resp = requests[1].value;
        const data = await resp.json();
        if (resp.ok) setJobs(getList(data));
      } catch {}
    }
    if (requests[2].status === 'fulfilled') {
      try {
        const resp = requests[2].value;
        const data = await resp.json();
        if (resp.ok) setInterviews(getList(data));
      } catch {}
    }
    if (initial) {
      setLoading(false);
      setCalendarLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    refreshCalendarData({ initial: true });
  }, [refreshCalendarData]);

  // Build events (same logic as Dashboard)
  const events = useMemo(() => {
    const result = [];
    jobs.forEach(job => {
      const status = String(job.status || '').toLowerCase();
      const company = job.company_name || 'Company';
      const title = job.job_title || 'Job application';
      if (status === 'wishlist') {
        const date = toDateKey(job.created_at || job.application_date);
        if (date) {
          result.push({
            id: `wishlist-${job.id}`,
            jobId: job.id,
            date,
            type: 'wishlist',
            title: company,
            subtitle: title,
              label: `${company} (Wishlist)`,
              details: job,
            url: `/jobs/${job.id}/edit`,
          });
        }
      } else {
        const date = toDateKey(job.application_date);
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
              details: job,
            url: `/jobs/${job.id}/edit`,
          });
        }
      }
      const followUpDate = toDateKey(job.follow_up_date);
      if (followUpDate) {
        result.push({
          id: `followup-${job.id}`,
          jobId: job.id,
          date: followUpDate,
          type: 'followup',
          title: company,
          subtitle: `Follow-up for ${title}`,
            label: `${company} (Follow-up)`,
            details: job,
          url: `/jobs/${job.id}/edit`,
        });
      }
    });
      interviews.forEach(interview => {
          const date = toDateKey(interview.interview_date);
          if (!date) return;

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
              details: interview,
              label: `${interview.company_name || 'Interview'} (Interview)`,
              url: interview.job_id ? `/jobs/${interview.job_id}/edit` : '/calendar',
          });
      });
    return result.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  }, [jobs, interviews]);

  function normalizeCalendarKeyPart(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  const jobsById = useMemo(() => {
    const map = new Map();
    jobs.forEach(job => {
      if (job?.id != null) map.set(String(job.id), job);
    });
    return map;
  }, [jobs]);

  const filteredEvents = useMemo(() => {
    const baseEvents =
      activeFilter === 'all'
        ? events
        : events.filter(ev => ev.type === activeFilter);

    const getGroupKey = event => {
      const dateKey = toDateKey(event.date);
      if (!dateKey) return '';

      const linkedJob = event.jobId ? jobsById.get(String(event.jobId)) : null;
      const company = normalizeCalendarKeyPart(
        event.details?.company_name || linkedJob?.company_name || event.title
      );
      const role = normalizeCalendarKeyPart(
        event.details?.job_title || linkedJob?.job_title || event.subtitle
      );

      if (!company || !role) return '';
      return `${dateKey}|${company}|${role}`;
    };

    const interviewKeys = new Set();
    baseEvents.forEach(ev => {
      if (ev.type === 'interview') {
        const key = getGroupKey(ev);
        if (key) interviewKeys.add(key);
      }
    });

    return baseEvents.filter(ev => {
      if (ev.type !== 'application') return true;
      const key = getGroupKey(ev);
      return !(key && interviewKeys.has(key));
    });
  }, [events, activeFilter, jobsById]);

  const selectedDateEvents = filteredEvents.filter(ev => ev.date === selectedDate);

  const selectedEvent = useMemo(
    () => events.find(ev => ev.id === selectedEventId) || null,
    [events, selectedEventId]
  );

  function openEventModal(event, initialMode = 'details') {
    if (!event) return;
    setModalInitialMode(initialMode);
    setSelectedEventId(event.id);
  }

  function closeEventModal() {
    setSelectedEventId(null);
    setModalInitialMode('details');
  }

  function changeMonth(direction) {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + direction, 1));
  }
    function goToday() {
        const today = new Date();
        setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
        setSelectedDate(toDateKey(today));
    }

    function selectDate(dateKey, { scrollOnMobile = true } = {}) {
        setSelectedDate(dateKey);
        if (
            scrollOnMobile &&
            typeof window !== 'undefined' &&
            window.matchMedia('(max-width: 900px)').matches
        ) {
            requestAnimationFrame(() => {
                detailsCardRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                    inline: 'nearest',
                });
            });
        }
    }

    function selectFilter(filter) {
        setActiveFilter(filter);
    }

    async function handleJobStatusChange(jobId, newStatus) {
        const job = jobs.find(
            item => String(item.id) === String(jobId)
        );

        if (!job || job.status === newStatus || statusSavingId !== null) {
            return { success: false };
        }

        setStatusSavingId(jobId);

        setStatusError(prev => ({
            ...prev,
            [jobId]: ''
        }));

        try {
            const res = await fetch(`${API_URL}/api/jobs/${jobId}`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify({ status: newStatus })
            });

            const data = await res.json();

            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Failed to update status.');
            }

            // Keep modal open if event id switches between wishlist-<id> and job-<id>
            if (selectedEventId === `wishlist-${jobId}` && newStatus !== 'Wishlist') {
                setSelectedEventId(`job-${jobId}`);
            } else if (selectedEventId === `job-${jobId}` && newStatus === 'Wishlist') {
                setSelectedEventId(`wishlist-${jobId}`);
            }

            await refreshCalendarData();
            showToast('success', `Status updated to ${newStatus === 'Wishlist' ? 'Saved Jobs' : newStatus}.`);
            return { success: true };

        } catch (err) {
            const msg = err.message || 'Failed to update status.';
            setStatusError(prev => ({
                ...prev,
                [jobId]: msg
            }));
            showToast('error', msg);
            return { success: false, message: msg };
        } finally {
            setStatusSavingId(null);
        }
    }

    async function handleUpdateJob(jobId, payload) {
        if (inFlightActionRef.current) return { success: false };
        inFlightActionRef.current = true;
        try {
            const res = await fetch(`${API_URL}/api/jobs/${jobId}`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Failed to update job application.');
            }

            if (selectedEventId === `wishlist-${jobId}` && payload.status !== 'Wishlist') {
                setSelectedEventId(`job-${jobId}`);
            } else if (selectedEventId === `job-${jobId}` && payload.status === 'Wishlist') {
                setSelectedEventId(`wishlist-${jobId}`);
            }

            await refreshCalendarData();
            showToast('success', 'Job application updated successfully.');
            return { success: true };
        } catch (err) {
            const msg = err.message || 'Failed to update job application.';
            showToast('error', msg);
            return { success: false, message: msg };
        } finally {
            inFlightActionRef.current = false;
        }
    }

    async function handleUpdateInterview(interviewId, payload) {
        if (inFlightActionRef.current) return { success: false };
        inFlightActionRef.current = true;
        try {
            const res = await fetch(`${API_URL}/api/interviews/${interviewId}`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Failed to update interview.');
            }
            await refreshCalendarData();
            showToast('success', 'Interview updated successfully.');
            return { success: true };
        } catch (err) {
            const msg = err.message || 'Failed to update interview.';
            showToast('error', msg);
            return { success: false, message: msg };
        } finally {
            inFlightActionRef.current = false;
        }
    }

    async function handleScheduleInterview(payload) {
        if (inFlightActionRef.current) return { success: false };
        inFlightActionRef.current = true;
        try {
            const res = await fetch(`${API_URL}/api/interviews`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Failed to schedule interview.');
            }
            await refreshCalendarData();
            showToast('success', 'Interview scheduled successfully.');
            return { success: true };
        } catch (err) {
            const msg = err.message || 'Failed to schedule interview.';
            showToast('error', msg);
            return { success: false, message: msg };
        } finally {
            inFlightActionRef.current = false;
        }
    }

    async function handleDeleteJob(jobId) {
        if (inFlightActionRef.current) return { success: false };
        inFlightActionRef.current = true;
        try {
            const res = await fetch(`${API_URL}/api/jobs/${jobId}`, {
                method: 'DELETE',
                headers: getAuthHeaders(),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Failed to delete job application.');
            }
            await refreshCalendarData();
            showToast('success', 'Job application deleted.');
            return { success: true };
        } catch (err) {
            const msg = err.message || 'Failed to delete job application.';
            showToast('error', msg);
            return { success: false, message: msg };
        } finally {
            inFlightActionRef.current = false;
        }
    }

    async function handleDeleteInterview(interviewId) {
        if (inFlightActionRef.current) return { success: false };
        inFlightActionRef.current = true;
        try {
            const res = await fetch(`${API_URL}/api/interviews/${interviewId}`, {
                method: 'DELETE',
                headers: getAuthHeaders(),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Failed to delete interview.');
            }
            await refreshCalendarData();
            showToast('success', 'Interview deleted.');
            return { success: true };
        } catch (err) {
            const msg = err.message || 'Failed to delete interview.';
            showToast('error', msg);
            return { success: false, message: msg };
        } finally {
            inFlightActionRef.current = false;
        }
    }

    function handleViewDetails(event, linkedJob) {
        closeEventModal();
        const targetJobId = event.jobId || linkedJob?.id || event.details?.id;
        if (targetJobId) {
            navigate(`/jobs/${targetJobId}/edit`);
        } else {
            navigate('/jobs');
        }
    }
  const calendarDays = useMemo(() => {
    const firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const start = new Date(firstDay);
    start.setDate(firstDay.getDate() - firstDay.getDay());
    const count = calendarView === 'month' ? 42 : 7;
    if (calendarView === 'week') {
      const selected = parseDate(selectedDate);
      start.setDate(selected.getDate() - selected.getDay());
    }
    return Array.from({ length: count }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const key = toDateKey(date);
      return {
        key,
        date,
        isCurrentMonth: date.getMonth() === currentMonth.getMonth(),
        isToday: key === toDateKey(new Date()),
        events: filteredEvents.filter(ev => ev.date === key),
      };
    });
  }, [currentMonth, calendarView, selectedDate, filteredEvents]);

    const filters = [
        { id: 'all', label: 'All Activities', icon: 'calendar-days' },
        { id: 'application', label: 'Job Applications', icon: 'briefcase-business' },
        { id: 'interview', label: 'Interviews', icon: 'users' },
        { id: 'followup', label: 'Follow-ups', icon: 'clock' },
        { id: 'wishlist', label: 'Saved Jobs', icon: 'heart' },
    ];

  if (loading) return <LoadingSpinner text="Loading dashboard..." />;

  return (
    <div className="jd-dashboard jd-calendar-page">
      <div className="jd-page-header">
        <div>
          <h1>Calendar</h1>
          <p>All your job‑search events in one place</p>
        </div>
      </div>

      {error && <div className="jd-warning">{error} Your calendar can still display available records.</div>}

      {toast && (
        <div
          className={`jd-toast ${toast.type === 'error' ? 'jd-toast-error' : 'jd-toast-success'}`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={18} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={18} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            className="jd-toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="jd-main-grid">
        {/* Calendar */}
        <section className="jd-calendar-card">
          <div className="jd-calendar-toolbar">
            <div className="jd-filter-tabs">
              {filters.map(filter => (
                <button
                  key={filter.id}
                  className={`jd-filter-btn ${activeFilter === filter.id ? 'active' : ''}`}
                  onClick={() => selectFilter(filter.id)}
                >
                  {filter.id === 'all' && <CalendarDays />}
                  {filter.id === 'application' && <BriefcaseBusiness />}
                  {filter.id === 'interview' && <Users />}
                  {filter.id === 'followup' && <Clock />}
                  {filter.id === 'wishlist' && <Heart />}
                  {filter.label}
                </button>
              ))}
            </div>
            <div className="jd-view-tabs">
              {['month', 'week', 'list'].map(view => (
                <button
                  key={view}
                  className={calendarView === view ? 'active' : ''}
                  onClick={() => setCalendarView(view)}
                >
                  {view.charAt(0).toUpperCase() + view.slice(1)}
                </button>
              ))}
            </div>

            <div className="jd-mobile-controls">
              <div className="jd-mobile-select-wrap">
                <Filter className="jd-mobile-select-icon" size={16} aria-hidden="true" />
                <select
                  aria-label="Filter calendar activities"
                  className="jd-mobile-select"
                  value={activeFilter}
                  onChange={e => selectFilter(e.target.value)}
                >
                  {filters.map(filter => (
                    <option key={filter.id} value={filter.id}>
                      {filter.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="jd-mobile-select-arrow" size={16} aria-hidden="true" />
              </div>

              <div className="jd-mobile-select-wrap">
                <CalendarDays className="jd-mobile-select-icon" size={16} aria-hidden="true" />
                <select
                  aria-label="Select calendar view"
                  className="jd-mobile-select"
                  value={calendarView}
                  onChange={e => setCalendarView(e.target.value)}
                >
                  {['month', 'week', 'list'].map(view => (
                    <option key={view} value={view}>
                      {view.charAt(0).toUpperCase() + view.slice(1)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="jd-mobile-select-arrow" size={16} aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="jd-calendar-navigation">
            <div className="jd-month-controls">
              <button onClick={() => changeMonth(-1)} aria-label="Previous month">‹</button>
              <button onClick={() => changeMonth(1)} aria-label="Next month">›</button>
              <h2>{formatMonth(currentMonth)}</h2>
            </div>
            <button className="jd-today-btn" onClick={goToday}>Today</button>
          </div>

          {calendarLoading ? (
            <div className="jd-calendar-empty">Loading calendar events...</div>
          ) : calendarView === 'list' ? (
            <div className="jd-list-view">
              {filteredEvents.length === 0 ? (
                <div className="jd-calendar-empty">No events available.</div>
              ) : (
                filteredEvents.map(event => (
                  <button
                    key={event.id}
                    type="button"
                    className={`jd-list-event ${event.type}`}
                    onClick={() => {
                      selectDate(event.date, { scrollOnMobile: false });
                      openEventModal(event, 'details');
                    }}
                  >
                    <strong>{formatDate(event.date)}</strong>
                    <span>{event.title}</span>
                    <small>{event.subtitle}</small>
                    <span className="jd-event-type">
                      {event.type === 'application' ? 'Job Application' :
                        event.type === 'followup' ? 'Follow-up' :
                        event.type === 'interview' ? 'Interview' : 'Wishlist'}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="jd-calendar-grid">
              <div className="jd-weekdays">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div key={day}>{day}</div>
                ))}
              </div>
              <div className={`jd-calendar-days${calendarView === 'week' ? ' jd-calendar-days--week' : ''}`}>
                {calendarDays.map(day => (
                  <div
                    key={day.key}
                    role="button"
                    tabIndex={0}
                    className={[
                      'jd-day-cell',
                      !day.isCurrentMonth ? 'outside' : '',
                      day.isToday ? 'today' : '',
                      selectedDate === day.key ? 'selected' : '',
                    ].join(' ')}
                    onClick={() => selectDate(day.key)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectDate(day.key);
                      }
                    }}
                  >
                    <span className="jd-day-number">{day.date.getDate()}</span>

                        <div className="jd-day-events">
                            {day.events.map(event => (
                                <span
                                    key={event.id}
                                    className={`jd-event-dot ${event.type}`}
                                    title={`${event.title} - ${event.subtitle}`}
                                    aria-hidden="true"
                                />
                            ))}
                        </div>

                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="jd-calendar-legend">
            <span><i className="application" /> Job Application</span>
            <span><i className="interview" /> Interview</span>
            <span><i className="followup" /> Follow-up</span>
            <span><i className="wishlist" /> Wishlist</span>
          </div>
        </section>

        {/* Selected date details */}
        <aside ref={detailsCardRef} className="jd-details-card">
          <div className="jd-details-heading">
            <h2>Selected Date Events</h2>
            <Link to="/jobs" className="jd-see-all-link">
              <span>See all</span>
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <h3>{formatDate(selectedDate)}</h3>
                  <div className="jd-details-list">
                      {selectedDateEvents.length > 0 ? (
                          selectedDateEvents.map(ev => (
                              <EventDetails
                                  key={ev.id}
                                  event={ev}
                                  jobs={jobs}
                                  formatDate={formatDate}
                                  toDateKey={toDateKey}
                                  onOpenModal={openEventModal}
                              />
                          ))
                      ) : (
                          <div className="jd-no-events">
                              <strong>No events scheduled for this date.</strong>
                              <p>Select another date or add a new activity.</p>
                          </div>
                      )}
                  </div>
          <Link
            to={selectedDate ? `/jobs/new?date=${encodeURIComponent(selectedDate)}&from=calendar` : '/jobs/new'}
            className="jd-add-event"
          >
            + Add Application
          </Link>
          <div className="jd-pro-tip"><strong>💡 Pro Tip</strong><p>Use the calendar filters to view applications, interviews, follow‑ups and wishlist activities separately.</p></div>
        </aside>
      </div>

      <CalendarEventModal
        event={selectedEvent}
        jobs={jobs}
        interviews={interviews}
        initialMode={modalInitialMode}
        onClose={closeEventModal}
        onStatusChange={handleJobStatusChange}
        onUpdateJob={handleUpdateJob}
        onUpdateInterview={handleUpdateInterview}
        onScheduleInterview={handleScheduleInterview}
        onDeleteJob={handleDeleteJob}
        onDeleteInterview={handleDeleteInterview}
        onViewDetails={handleViewDetails}
        statusSaving={
          Boolean(selectedEvent?.jobId) &&
          String(statusSavingId) === String(selectedEvent.jobId)
        }
      />
    </div>
  );
}




function cleanEventValue(value) {
    if (value === null || value === undefined) return '';
    const str = String(value).trim();
    if (!str || str === 'undefined' || str === 'null') return '';
    return str;
}

function formatRelativeTime(value, toDateKey, formatDate) {
    const cleaned = cleanEventValue(value);
    if (!cleaned) return '';

    const hasTime = cleaned.includes('T') || /\d{2}:\d{2}/.test(cleaned);
    let targetDate;
    if (hasTime) {
        targetDate = new Date(cleaned);
    } else {
        const key = toDateKey ? toDateKey(cleaned) : cleaned;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return '';
        const [y, m, d] = key.split('-').map(Number);
        targetDate = new Date(y, m - 1, d, 12, 0, 0);
    }

    if (Number.isNaN(targetDate.getTime())) return '';

    const diffMs = Date.now() - targetDate.getTime();
    if (diffMs < 0) {
        const futureMins = Math.round(Math.abs(diffMs) / 60000);
        if (futureMins < 60) return `in ${Math.max(1, futureMins)}m`;
        const futureHours = Math.round(futureMins / 60);
        if (futureHours < 24) return `in ${futureHours}h`;
        const futureDays = Math.round(futureHours / 24);
        if (futureDays < 7) return `in ${futureDays}d`;
        const key = toDateKey ? toDateKey(cleaned) : cleaned;
        return formatDate ? formatDate(key) : key;
    }

    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;

    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;

    const weeks = Math.floor(days / 7);
    if (weeks < 5) return `${weeks}w ago`;

    const months = Math.floor(days / 30);
    if (months < 12) return `${months}mo ago`;

    const years = Math.floor(days / 365);
    return `${years}y ago`;
}

function resolveStatusDisplay(event, linkedJob) {
    const details = event.details || {};
    if (event.type === 'interview') {
        return { label: 'Interview', tone: 'interview' };
    }
    if (event.type === 'followup') {
        return { label: 'Follow-up', tone: 'followup' };
    }
    if (event.type === 'wishlist') {
        return { label: 'Wishlist', tone: 'wishlist' };
    }

    const rawStatus =
        cleanEventValue(linkedJob?.status) ||
        cleanEventValue(details.status) ||
        cleanEventValue(event.status) ||
        'Applied';

    const normalized = rawStatus.toLowerCase();
    if (normalized === 'applied' || normalized === 'submitted') {
        return { label: rawStatus, tone: 'applied' };
    }
    if (normalized.includes('more details') || normalized === 'needs more details') {
        return { label: rawStatus, tone: 'needs-more-details' };
    }
    if (normalized === 'interview') {
        return { label: rawStatus, tone: 'interview' };
    }
    if (normalized === 'rejected') {
        return { label: rawStatus, tone: 'rejected' };
    }
    if (normalized.includes('offer')) {
        return { label: rawStatus, tone: 'offer' };
    }
    if (normalized === 'wishlist' || normalized === 'saved jobs') {
        return { label: 'Wishlist', tone: 'wishlist' };
    }
    if (normalized.includes('follow')) {
        return { label: rawStatus, tone: 'followup' };
    }
    return { label: rawStatus, tone: 'applied' };
}

function EventDetails({
    event,
    jobs = [],
    formatDate,
    toDateKey,
    onOpenModal,
}) {
    const [logoFailed, setLogoFailed] = useState(false);
    const details = event.details || {};
    const isInterview = event.type === 'interview';

    const linkedJob = event.jobId
        ? jobs.find(job => String(job.id) === String(event.jobId))
        : null;

    const companyName =
        cleanEventValue(details.company_name) ||
        cleanEventValue(linkedJob?.company_name) ||
        cleanEventValue(event.title);

    const jobTitle =
        cleanEventValue(details.job_title) ||
        cleanEventValue(linkedJob?.job_title) ||
        cleanEventValue(event.subtitle);

    const logoUrl =
        cleanEventValue(details.company_logo) ||
        cleanEventValue(linkedJob?.company_logo);

    const initials = companyName ? companyName.substring(0, 2).toUpperCase() : '?';

    const { label: statusLabel, tone: statusTone } = resolveStatusDisplay(event, linkedJob);

    const timestampSource = isInterview
        ? cleanEventValue(details.interview_date) ||
          cleanEventValue(details.created_at) ||
          cleanEventValue(event.date)
        : cleanEventValue(details.created_at) ||
          cleanEventValue(details.updated_at) ||
          cleanEventValue(details.application_date) ||
          cleanEventValue(event.date);

    const relativeTime = formatRelativeTime(timestampSource, toDateKey, formatDate);

    return (
        <div
            className={`jd-event-listing status-${statusTone}`}
            onClick={() => onOpenModal && onOpenModal(event, 'details')}
        >
            <div className="jd-listing-status-bar">
                <span className="jd-listing-status-label">
                    <span className="jd-status-dot" aria-hidden="true" />
                    <span>{statusLabel}</span>
                </span>
                {relativeTime && (
                    <span className="jd-listing-time">{relativeTime}</span>
                )}
            </div>

            <div className="jd-listing-body">
                <div className="jd-listing-logo" aria-hidden="true">
                    {logoUrl && !logoFailed ? (
                        <img
                            src={logoUrl}
                            alt=""
                            onError={() => setLogoFailed(true)}
                        />
                    ) : (
                        <span>{initials}</span>
                    )}
                </div>

                <div className="jd-listing-info">
                    <strong className="jd-listing-title">
                        {jobTitle || companyName}
                    </strong>
                    {companyName && jobTitle && (
                        <span className="jd-listing-company">{companyName}</span>
                    )}
                </div>

                <div className="jd-listing-actions">
                    <button
                        type="button"
                        className="jd-listing-action-btn"
                        title="View event details"
                        aria-label="View event details"
                        onClick={e => {
                            e.stopPropagation();
                            if (onOpenModal) onOpenModal(event, 'details');
                        }}
                    >
                        <Eye size={15} aria-hidden="true" />
                    </button>

                    <button
                        type="button"
                        className="jd-listing-action-btn"
                        title={isInterview ? 'Edit interview' : 'Edit application'}
                        aria-label={isInterview ? 'Edit interview' : 'Edit application'}
                        onClick={e => {
                            e.stopPropagation();
                            if (onOpenModal) onOpenModal(event, 'edit');
                        }}
                    >
                        <Pencil size={15} aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>
    );
}




/* =========================================================
   Professional Job Tracker Calendar Page
   ========================================================= */
