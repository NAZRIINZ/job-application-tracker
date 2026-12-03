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
  CalendarPlus,
  Clock,
  List,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  User,
  Video,
} from 'lucide-react';
import './Interviews.css';

const RESULT_BADGE_MAP = {
  Scheduled: 'interview-result-badge interview-result-scheduled',
  Completed: 'interview-result-badge interview-result-completed',
  Passed: 'interview-result-badge interview-result-passed',
  Failed: 'interview-result-badge interview-result-failed',
  Cancelled: 'interview-result-badge interview-result-cancelled',
};

export default function Interviews() {
  const { getAuthHeaders } = useAuth();

  const [interviews, setInterviews] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // View mode & filter
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [resultFilter, setResultFilter] = useState('All');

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

  const filteredInterviews =
    resultFilter === 'All'
      ? interviews
      : interviews.filter(i => (i.result || 'Scheduled') === resultFilter);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Interviews</h1>
          <p className="page-subtitle">
            {interviews.length} scheduled round{interviews.length !== 1 ? 's' : ''}
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => openAddForm()}>
          <CalendarPlus size={16} />
          <span>Schedule Interview</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Toolbar: View Toggle & Result Filter */}
      <div className="interviews-toolbar">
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

        {viewMode === 'list' && (
          <div className="interviews-filter-pills">
            {['All', ...INTERVIEW_RESULTS].map(status => (
              <button
                key={status}
                type="button"
                className={`interviews-filter-pill ${resultFilter === status ? 'active' : ''}`}
                onClick={() => setResultFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewMode === 'calendar' ? (
        <InterviewCalendar
          events={interviewEvents}
          onEventClick={handleCalendarClick}
          onDateClick={handleDateClick}
        />
      ) : filteredInterviews.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon">📅</div>
            <p className="empty-title">
              {resultFilter === 'All'
                ? 'No interviews scheduled yet'
                : `No ${resultFilter.toLowerCase()} interviews`}
            </p>
            <p className="empty-desc">
              {resultFilter === 'All'
                ? 'Schedule an interview round to track dates, interviewers, and notes.'
                : 'Try selecting a different status filter or schedule a new interview.'}
            </p>
            {resultFilter === 'All' && (
              <button className="btn btn-primary" onClick={() => openAddForm()}>
                <CalendarPlus size={16} />
                <span>Schedule First Interview</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="interviews-list">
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
                : startLabel || 'Time not set';
            const isUrl = isHttpUrl(parsed.interview_location);

            return (
              <article key={interview.id} className="interview-card">
                <div className="interview-card-header">
                  <div>
                    <h2 className="interview-card-company">{company}</h2>
                    <p className="interview-card-position">{position}</p>
                  </div>

                  <div className="interview-card-badges">
                    <span className="badge badge-indigo">
                      {parsed.interview_type}
                    </span>
                    <span className={RESULT_BADGE_MAP[parsed.result] || 'interview-result-badge interview-result-scheduled'}>
                      {parsed.result}
                    </span>
                  </div>
                </div>

                <div className="interview-meta-grid">
                  <div className="interview-meta-row">
                    <CalendarDays size={15} />
                    <span>{formatInterviewDate(parsed.interview_date)}</span>
                  </div>

                  <div className="interview-meta-row">
                    <Clock size={15} />
                    <span>{timeRange}</span>
                  </div>

                  {parsed.interviewer_name && (
                    <div className="interview-meta-row">
                      <User size={15} />
                      <span>{parsed.interviewer_name}</span>
                    </div>
                  )}

                  {parsed.interviewer_email && (
                    <div className="interview-meta-row">
                      <Mail size={15} />
                      <a
                        href={`mailto:${parsed.interviewer_email}`}
                        className="interview-meta-link"
                      >
                        {parsed.interviewer_email}
                      </a>
                    </div>
                  )}

                  {parsed.interview_location && (
                    <div className="interview-meta-row">
                      {isUrl ? <Video size={15} /> : <MapPin size={15} />}
                      {isUrl ? (
                        <a
                          href={parsed.interview_location}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="interview-meta-link"
                        >
                          Join Meeting Link
                        </a>
                      ) : (
                        <span>{parsed.interview_location}</span>
                      )}
                    </div>
                  )}
                </div>

                {parsed.notes && (
                  <p className="interview-notes-box">{parsed.notes}</p>
                )}

                <div className="interview-card-actions">
                  <button
                    type="button"
                    className="interview-action-btn"
                    onClick={() => openEditForm(interview)}
                  >
                    <Pencil size={14} />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    className="interview-action-btn is-danger"
                    onClick={() =>
                      setDeleteModal({
                        open: true,
                        id: interview.id,
                        label: `${company} (${parsed.interview_type})`,
                      })
                    }
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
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
