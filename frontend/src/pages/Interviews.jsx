// ============================================================
// Interviews.jsx - Manage interview schedule & listing
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import API_URL from '../api';
import { LoadingSpinner, ConfirmModal } from '../components/Layout';
import InterviewFormSections from '../components/InterviewFormSections';
import {
  INTERVIEW_RESULTS,
  createInitialInterviewForm,
  parseInterviewToForm,
  serializeInterviewPayload,
  validateInterviewForm,
  formatInterviewDate,
  formatInterviewTime,
  isHttpUrl,
} from '../utils/interviewFormUtils';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ExternalLink,
  List,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import './Interviews.css';

const RESULT_BADGE_MAP = {
  Scheduled: 'badge badge-applied',
  Completed: 'badge badge-wishlist',
  Passed: 'badge badge-offer',
  Failed: 'badge badge-rejected',
  Cancelled: 'badge badge-interview',
};

export default function Interviews() {
  const { getAuthHeaders } = useAuth();

  const [interviews, setInterviews] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // View mode & filters (aligned with My Applications)
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(() => createInitialInterviewForm());
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Delete modal
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, label: '' });
  const [deleting, setDeleting] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [intRes, jobRes] = await Promise.all([
        fetch(`${API_URL}/api/interviews`, { headers: getAuthHeaders() }),
        fetch(`${API_URL}/api/jobs?limit=100`, { headers: getAuthHeaders() }),
      ]);
      const [intData, jobData] = await Promise.all([intRes.json(), jobRes.json()]);

      if (intData.success) setInterviews(intData.data);
      else setError(intData.message || 'Failed to load interviews.');

      if (jobData.success) setJobs(jobData.data);
    } catch {
      setError('Cannot connect to server.');
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
    setFormError('');
  }

  function openAddForm(prefill = {}) {
    setForm(createInitialInterviewForm(prefill));
    setFormErrors({});
    setFormError('');
    setEditMode(false);
    setEditId(null);
    setShowForm(true);
  }

  function openEditForm(interview) {
    setForm(parseInterviewToForm(interview));
    setFormErrors({});
    setFormError('');
    setEditMode(true);
    setEditId(interview.id);
    setShowForm(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (saving) return;

    const errs = validateInterviewForm(form, interviews, editId);
    setFormErrors(errs);
    if (errs.duplicate) {
      setFormError(errs.duplicate);
      return;
    }
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    setFormError('');

    try {
      const url = editMode
        ? `${API_URL}/api/interviews/${editId}`
        : `${API_URL}/api/interviews`;
      const method = editMode ? 'PUT' : 'POST';

      const payload = serializeInterviewPayload(form);

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setShowForm(false);
        fetchAll();
      } else {
        setFormError(data.message || 'Failed to save interview.');
      }
    } catch {
      setFormError('Cannot connect to server.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`${API_URL}/api/interviews/${deleteModal.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setDeleteModal({ open: false, id: null, label: '' });
        fetchAll();
      } else {
        alert(data.message || 'Delete failed.');
      }
    } catch {
      alert('Server error.');
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <LoadingSpinner text="Loading interviews..." />;
  }

  // Build calendar events from all interviews
  const interviewEvents = interviews.map(interview => {
    const job = jobs.find(j => String(j.id) === String(interview.job_id));
    return {
      id: interview.id,
      date: interview.interview_date,
      company: interview.company_name || job?.company_name || 'Unknown Company',
      jobTitle: interview.job_title || job?.job_title || '',
      interviewType: interview.interview_type || 'Interview',
      interviewTime: interview.interview_time || '',
      result: interview.result || 'Scheduled',
    };
  });

  const handleCalendarClick = event => {
    const selectedInterview = interviews.find(
      interview => String(interview.id) === String(event.id)
    );
    if (selectedInterview) {
      openEditForm(selectedInterview);
    }
  };

  const handleDateClick = date => {
    openAddForm({ interview_date: date });
  };

  // Full-page Add / Edit Interview Form
  if (showForm) {
    return (
      <div className="form-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">
              {editMode ? 'Edit Interview' : 'Schedule Interview'}
            </h1>
            <p className="page-subtitle">
              {editMode
                ? 'Update your interview schedule, contact details, and outcome'
                : 'Schedule a new interview round for an application'}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowForm(false)}
          >
            <ArrowLeft size={16} />
            <span>Back to Interviews</span>
          </button>
        </div>

        {formError && (
          <div className="alert alert-danger" role="alert">
            <AlertTriangle size={18} />
            <span>{formError}</span>
          </div>
        )}

        <InterviewFormSections
          form={form}
          jobs={jobs}
          errors={formErrors}
          onChange={handleChange}
          onSubmit={handleSave}
          onCancel={() => setShowForm(false)}
          saving={saving}
          submitLabel={editMode ? 'Update Interview' : 'Schedule Interview'}
          savingLabel="Saving..."
        />
      </div>
    );
  }

  const normalizedSearch = search.trim().toLowerCase();
  const filteredInterviews = interviews.filter(interview => {
    const matchesResult = !resultFilter || (interview.result || 'Scheduled') === resultFilter;
    if (!matchesResult) return false;
    if (!normalizedSearch) return true;

    const parsed = parseInterviewToForm(interview);
    const job = jobs.find(j => String(j.id) === String(interview.job_id));
    const company = (interview.company_name || job?.company_name || '').toLowerCase();
    const position = (interview.job_title || job?.job_title || '').toLowerCase();
    const interviewer = (parsed.interviewer_name || '').toLowerCase();
    const type = (parsed.interview_type || '').toLowerCase();

    return (
      company.includes(normalizedSearch) ||
      position.includes(normalizedSearch) ||
      interviewer.includes(normalizedSearch) ||
      type.includes(normalizedSearch)
    );
  });

  const hasFilters = Boolean(search.trim() || resultFilter);

  return (
    <div className="page-container">
      {/* Page header — aligned with My Applications */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Interviews</h1>
          <p className="page-subtitle">
            {interviews.length} total interview{interviews.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="interviews-header-actions">
          <div className="interviews-view-toggle" role="tablist" aria-label="Interview view">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              className={`interviews-view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={15} />
              <span>List View</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'calendar'}
              className={`interviews-view-btn ${viewMode === 'calendar' ? 'active' : ''}`}
              onClick={() => setViewMode('calendar')}
            >
              <CalendarDays size={15} />
              <span>Calendar View</span>
            </button>
          </div>

          <button className="btn btn-primary" onClick={() => openAddForm()}>
            + Schedule Interview
          </button>
        </div>
      </div>

      {/* Search and filters — matching My Applications */}
      {viewMode === 'list' && (
        <div className="card mb-16">
          <div className="card-body" style={{ padding: '16px 20px' }}>
            <div className="filters-bar">
              <div className="search-box">
                <span className="search-icon" aria-hidden="true">
                  <Search size={16} />
                </span>
                <input
                  type="text"
                  className="form-control"
                  aria-label="Search interviews"
                  placeholder="Search by company, position, type, or interviewer..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <div className="filter-select">
                <select
                  className="form-control"
                  value={resultFilter}
                  onChange={e => setResultFilter(e.target.value)}
                  aria-label="Filter by interview status"
                >
                  <option value="">All Statuses</option>
                  {INTERVIEW_RESULTS.map(status => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setSearch('');
                    setResultFilter('');
                  }}
                >
                  <X size={15} />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="alert alert-danger" role="alert">
          <AlertTriangle size={15} style={{ verticalAlign: 'middle' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Content */}
      {viewMode === 'calendar' ? (
        <InterviewCalendar
          events={interviewEvents}
          onEventClick={handleCalendarClick}
          onDateClick={handleDateClick}
        />
      ) : filteredInterviews.length === 0 ? (
        <div className="card jobs-empty-card">
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">
              {hasFilters ? <Search size={26} /> : <CalendarDays size={26} />}
            </div>
            <p className="empty-title">
              {hasFilters ? 'No matching interviews' : 'No interviews yet'}
            </p>
            <p className="empty-desc">
              {hasFilters
                ? 'Try adjusting your search or status filter'
                : 'Start by scheduling your first interview round'}
            </p>
            {!hasFilters && (
              <button className="btn btn-primary" onClick={() => openAddForm()}>
                Schedule First Interview
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Company / Role</th>
                  <th>Type</th>
                  <th>Date &amp; Time</th>
                  <th>Interviewer / Location</th>
                  <th>Result</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInterviews.map(interview => {
                  const parsed = parseInterviewToForm(interview);
                  const job = jobs.find(j => String(j.id) === String(interview.job_id));
                  const company = interview.company_name || job?.company_name || 'Company';
                  const position = interview.job_title || job?.job_title || 'Position';
                  const startLabel = formatInterviewTime(parsed.start_time);
                  const endLabel = formatInterviewTime(parsed.end_time);
                  const timeRange =
                    startLabel && endLabel
                      ? `${startLabel} – ${endLabel}`
                      : startLabel || '—';
                  const isUrl = isHttpUrl(parsed.interview_location);

                  return (
                    <tr key={interview.id}>
                      <td>
                        <div className="company-cell">
                          <span className="company-name">{company}</span>
                          <span className="job-title-small">{position}</span>
                        </div>
                      </td>

                      <td>
                        <span className="badge badge-indigo">{parsed.interview_type}</span>
                      </td>

                      <td>
                        <div className="interview-detail-stack">
                          <span className="text-sm">{formatInterviewDate(parsed.interview_date)}</span>
                          <span className="interview-subtext">{timeRange}</span>
                        </div>
                      </td>

                      <td>
                        <div className="interview-detail-stack">
                          <span className="text-sm">
                            {parsed.interviewer_name || '—'}
                          </span>
                          {parsed.interviewer_email && (
                            <span className="interview-subtext">{parsed.interviewer_email}</span>
                          )}
                          {parsed.interview_location && !isUrl && (
                            <span className="interview-subtext">{parsed.interview_location}</span>
                          )}
                          {isUrl && (
                            <a
                              href={parsed.interview_location}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="interview-subtext interview-link"
                            >
                              Meeting Link
                            </a>
                          )}
                        </div>
                      </td>

                      <td>
                        <span
                          className={
                            RESULT_BADGE_MAP[parsed.result] || 'badge badge-applied'
                          }
                        >
                          {parsed.result}
                        </span>
                      </td>

                      <td>
                        <div className="action-buttons">
                          {isUrl && (
                            <a
                              href={parsed.interview_location}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-icon"
                              title="Open meeting link"
                            >
                              <ExternalLink size={15} />
                            </a>
                          )}

                          <button
                            type="button"
                            className="btn btn-icon"
                            title="Edit interview"
                            aria-label={`Edit interview for ${company}`}
                            onClick={() => openEditForm(interview)}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            className="btn btn-icon btn-icon-danger"
                            title="Delete interview"
                            aria-label={`Delete interview for ${company}`}
                            onClick={() =>
                              setDeleteModal({
                                open: true,
                                id: interview.id,
                                label: `${company} (${parsed.interview_type})`,
                              })
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteModal.open}
        title="Delete Interview"
        description={`Are you sure you want to delete the interview for "${deleteModal.label}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteModal({ open: false, id: null, label: '' })}
        loading={deleting}
      />
    </div>
  );
}

// ============================================================
// InterviewCalendar - Monthly calendar with interview details
// ============================================================

function getDateKey(value) {
  if (!value) return '';

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function InterviewCalendar({ events, onEventClick, onDateClick }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const todayKey = getDateKey(new Date());
  const firstDay = new Date(year, month, 1).getDay();

  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const dayNumber = index - firstDay + 1;
    return new Date(year, month, dayNumber);
  });

  function changeMonth(amount) {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + amount, 1));
  }

  function getEventStyle(event) {
    const eventDate = getDateKey(event.date);
    const result = String(event.result).toLowerCase();

    if (result === 'cancelled') {
      return { background: '#fee2e2', color: '#b91c1c', border: '#ef4444' };
    }
    if (result === 'completed' || result === 'passed') {
      return { background: '#dcfce7', color: '#166534', border: '#22c55e' };
    }
    if (eventDate < todayKey) {
      return { background: '#f1f5f9', color: '#64748b', border: '#94a3b8' };
    }
    return { background: '#dbeafe', color: '#1d4ed8', border: '#3b82f6' };
  }

  const monthEvents = events.reduce((grouped, event) => {
    const key = getDateKey(event.date);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(event);
    return grouped;
  }, {});

  return (
    <div className="card interview-calendar-card" style={{ padding: '20px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '20px',
        }}
      >
        <h2 className="card-title">
          {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className="btn btn-secondary" onClick={() => changeMonth(-1)}>
            ←
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setCurrentMonth(new Date())}
          >
            Today
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => changeMonth(1)}>
            →
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '18px',
          fontSize: '13px',
        }}
      >
        <span style={{ color: '#2563eb' }}>● Upcoming</span>
        <span style={{ color: '#16a34a' }}>● Completed / Passed</span>
        <span style={{ color: '#64748b' }}>● Past</span>
        <span style={{ color: '#dc2626' }}>● Cancelled</span>
      </div>

      <div
        className="interview-calendar-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          borderTop: '1px solid #e5e7eb',
          borderLeft: '1px solid #e5e7eb',
        }}
      >
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div
            key={day}
            style={{
              textAlign: 'center',
              padding: '12px 2px',
              fontWeight: '600',
              fontSize: '13px',
              background: '#f8fafc',
              borderRight: '1px solid #e5e7eb',
              borderBottom: '1px solid #e5e7eb',
            }}
          >
            {day}
          </div>
        ))}

        {calendarDays.map((date, index) => {
          const dateKey = getDateKey(date);
          const isCurrentMonth = date.getMonth() === month;
          const isToday = dateKey === todayKey;
          const dayEvents = monthEvents[dateKey] || [];

          return (
            <div
              key={index}
              onClick={() => onDateClick(dateKey)}
              title="Click to schedule an interview"
              style={{
                minWidth: 0,
                minHeight: '125px',
                padding: '6px',
                background: isCurrentMonth ? '#ffffff' : '#f8fafc',
                borderRight: '1px solid #e5e7eb',
                borderBottom: '1px solid #e5e7eb',
                overflow: 'hidden',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '6px' }}>
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '25px',
                    height: '25px',
                    borderRadius: '50%',
                    background: isToday ? '#2563eb' : 'transparent',
                    color: isToday ? '#ffffff' : isCurrentMonth ? '#334155' : '#94a3b8',
                    fontSize: '13px',
                    fontWeight: isToday ? '700' : '500',
                  }}
                >
                  {date.getDate()}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {dayEvents.map(event => {
                  const colors = getEventStyle(event);
                  const time = formatInterviewTime(event.interviewTime);

                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        onEventClick(event);
                      }}
                      title={`${event.company} - ${event.interviewType} - ${time}`}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '6px',
                        borderRadius: '5px',
                        border: 'none',
                        borderLeft: `3px solid ${colors.border}`,
                        background: colors.background,
                        color: colors.color,
                        cursor: 'pointer',
                        fontSize: '11px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          fontWeight: '700',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {event.company}
                      </div>
                      <div
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: '2px',
                        }}
                      >
                        {event.interviewType}
                      </div>
                      {time && <div style={{ marginTop: '2px' }}>{time}</div>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {events.length === 0 && (
        <p style={{ textAlign: 'center', color: '#64748b', padding: '20px' }}>
          No interviews scheduled yet.
        </p>
      )}
    </div>
  );
}
