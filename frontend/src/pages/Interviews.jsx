// ============================================================
// Interviews.jsx - Manage interview schedule & listing
// ============================================================
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API_URL from '../api';
import { LoadingSpinner, ConfirmModal } from '../components/Layout';
import InterviewFormSections from '../components/InterviewFormSections';
import CalendarEventModal from '../components/CalendarEventModal';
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
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  List,
  Pencil,
  Plus,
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
  const navigate = useNavigate();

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

  // Delete modal (list view)
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, label: '' });
  const [deleting, setDeleting] = useState(false);

  // Shared CalendarEventModal + Multi-interview day picker state
  const [selectedInterviewId, setSelectedInterviewId] = useState(null);
  const [dayPickerState, setDayPickerState] = useState(null);
  const [statusSavingId, setStatusSavingId] = useState(null);
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const inFlightActionRef = useRef(false);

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

  const refreshData = useCallback(async ({ initial = false } = {}) => {
    if (initial) {
      setLoading(true);
      setError('');
    }
    try {
      const [intRes, jobRes] = await Promise.all([
        fetch(`${API_URL}/api/interviews`, { headers: getAuthHeaders() }),
        fetch(`${API_URL}/api/jobs?limit=100`, { headers: getAuthHeaders() }),
      ]);
      const [intData, jobData] = await Promise.all([intRes.json(), jobRes.json()]);

      if (intData.success) setInterviews(intData.data);
      else if (initial) setError(intData.message || 'Failed to load interviews.');

      if (jobData.success) setJobs(jobData.data);
    } catch {
      if (initial) setError('Cannot connect to server.');
    } finally {
      if (initial) setLoading(false);
    }
  }, [getAuthHeaders]);

  const fetchAll = useCallback(() => refreshData({ initial: true }), [refreshData]);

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

  const selectedCalendarEvent = useMemo(() => {
    if (!selectedInterviewId) return null;
    const interview = interviews.find(item => String(item.id) === String(selectedInterviewId));
    if (!interview) return null;
    const job = jobs.find(j => String(j.id) === String(interview.job_id));
    return {
      id: `interview-${interview.id}`,
      interviewId: interview.id,
      jobId: interview.job_id,
      date: getDateKey(interview.interview_date),
      type: 'interview',
      title: interview.company_name || job?.company_name || 'Interview',
      subtitle: interview.job_title || job?.job_title || interview.interview_type || 'Interview',
      time: interview.interview_time ? String(interview.interview_time).slice(0, 5) : '',
      notes: interview.notes || '',
      details: {
        ...interview,
        company_name: interview.company_name || job?.company_name || '',
        job_title: interview.job_title || job?.job_title || '',
      },
      label: `${interview.company_name || job?.company_name || 'Interview'} (Interview)`,
      url: '/interviews',
    };
  }, [selectedInterviewId, interviews, jobs]);

  async function handleModalStatusChange(jobId, newStatus) {
    const job = jobs.find(item => String(item.id) === String(jobId));
    if (!job || job.status === newStatus || statusSavingId !== null) {
      return { success: false };
    }
    setStatusSavingId(jobId);
    try {
      const res = await fetch(`${API_URL}/api/jobs/${jobId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update status.');
      }
      await refreshData();
      showToast('success', `Application status updated to ${newStatus === 'Wishlist' ? 'Saved Jobs' : newStatus}.`);
      return { success: true };
    } catch (err) {
      const msg = err.message || 'Failed to update status.';
      showToast('error', msg);
      return { success: false, message: msg };
    } finally {
      setStatusSavingId(null);
    }
  }

  async function handleModalUpdateJob(jobId, payload) {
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
      await refreshData();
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

  async function handleModalUpdateInterview(interviewId, payload) {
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
      await refreshData();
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

  async function handleModalScheduleInterview(payload) {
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
      await refreshData();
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

  async function handleModalDeleteJob(jobId) {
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
      await refreshData();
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

  async function handleModalDeleteInterview(interviewId) {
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
      await refreshData();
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

  function handleModalViewDetails(event, linkedJob) {
    setSelectedInterviewId(null);
    if (event.type === 'interview') {
      setViewMode('list');
      return;
    }
    const targetJobId = event.jobId || linkedJob?.id;
    if (targetJobId) {
      navigate(`/jobs/${targetJobId}/edit`);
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
    setDayPickerState(null);
    setSelectedInterviewId(event.id);
  };

  const handleMultiEventDateClick = (dateKey, dayEvents) => {
    setDayPickerState({ dateKey, events: dayEvents });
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
    <div className={`page-container ${viewMode === 'calendar' ? 'interviews-calendar-page' : ''}`}>
      {/* Page header — exact same structure & alignment as My Applications */}
      <div className="page-header jobs-page-header interviews-page-header">
        <div>
          <h1 className="page-title">Interviews</h1>
          <p className="page-subtitle">
            {interviews.length} total interview{interviews.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="jobs-header-actions">
          <button
            type="button"
            className="btn btn-primary jobs-add-btn interviews-schedule-btn"
            onClick={() => openAddForm()}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Schedule Interview</span>
          </button>
        </div>
      </div>

      {/* View mode toggle */}
      <div className="interviews-view-bar">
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
      </div>

      {toast && (
        <div
          className={`ic-toast ${toast.type === 'error' ? 'ic-toast-error' : 'ic-toast-success'}`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={17} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={17} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            className="ic-toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Search and filters — matching My Applications */}
      {viewMode === 'list' && (
        <div className="card mb-16">
          <div className="card-body" style={{ padding: '16px 20px' }}>
            <div className="filters-bar">
              <div className="search-box">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  className="form-control"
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
                  ✕ Clear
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
          onMultiEventDateClick={handleMultiEventDateClick}
        />
      ) : filteredInterviews.length === 0 ? (
        <div className="card jobs-empty-card">
          <div className="empty-state">
            <div className="empty-icon">{hasFilters ? '🔍' : '📅'}</div>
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
                            onClick={() => openEditForm(interview)}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            className="btn btn-icon"
                            title="Delete interview"
                            onClick={() =>
                              setDeleteModal({
                                open: true,
                                id: interview.id,
                                label: `${company} (${parsed.interview_type})`,
                              })
                            }
                            style={{ color: '#ef4444' }}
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

      {/* Multi-interview selection sheet for dates with multiple interviews */}
      {dayPickerState && (
        <div
          className="ic-day-picker-overlay"
          onClick={() => setDayPickerState(null)}
        >
          <div
            className="ic-day-picker"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ic-day-picker-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="ic-day-picker-header">
              <div>
                <h3 id="ic-day-picker-title">
                  {formatInterviewDate(dayPickerState.dateKey)}
                </h3>
                <p>
                  {dayPickerState.events.length} interviews scheduled — select one to view
                </p>
              </div>
              <button
                type="button"
                className="ic-day-picker-close"
                onClick={() => setDayPickerState(null)}
                aria-label="Close interview selector"
              >
                <X size={16} />
              </button>
            </div>

            <div className="ic-day-picker-list">
              {dayPickerState.events.map(ev => {
                const timeLabel = formatInterviewTime(ev.interviewTime);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    className="ic-day-picker-item"
                    onClick={() => handleCalendarClick(ev)}
                  >
                    <div className="ic-day-picker-info">
                      <strong>{ev.company}</strong>
                      <span>
                        {ev.interviewType}
                        {timeLabel ? ` · ${timeLabel}` : ''}
                        {ev.result ? ` · ${ev.result}` : ''}
                      </span>
                    </div>
                    <ChevronRight size={16} color="#64748b" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div className="ic-day-picker-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDayPickerState(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const targetDate = dayPickerState.dateKey;
                  setDayPickerState(null);
                  handleDateClick(targetDate);
                }}
              >
                <Plus size={15} aria-hidden="true" />
                <span>Schedule Another</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reused Calendar Event Details Modal */}
      <CalendarEventModal
        event={selectedCalendarEvent}
        jobs={jobs}
        interviews={interviews}
        onClose={() => setSelectedInterviewId(null)}
        onStatusChange={handleModalStatusChange}
        onUpdateJob={handleModalUpdateJob}
        onUpdateInterview={handleModalUpdateInterview}
        onScheduleInterview={handleModalScheduleInterview}
        onDeleteJob={handleModalDeleteJob}
        onDeleteInterview={handleModalDeleteInterview}
        onViewDetails={handleModalViewDetails}
        statusSaving={
          Boolean(selectedCalendarEvent?.jobId) &&
          String(statusSavingId) === String(selectedCalendarEvent.jobId)
        }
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

function InterviewCalendar({
  events,
  onEventClick,
  onDateClick,
  onMultiEventDateClick,
}) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const todayKey = getDateKey(new Date());
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const rowCount = Math.ceil((firstDay + daysInMonth) / 7);
  const cellCount = rowCount * 7;

  const calendarDays = Array.from({ length: cellCount }, (_, index) => {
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

  function handleCellClick(dateKey, dayEvents) {
    const isCompactViewport =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(max-width: 768px)').matches;

    if (isCompactViewport && dayEvents.length === 1) {
      onEventClick(dayEvents[0]);
      return;
    }

    if (isCompactViewport && dayEvents.length > 1 && onMultiEventDateClick) {
      onMultiEventDateClick(dateKey, dayEvents);
      return;
    }

    onDateClick(dateKey);
  }

  return (
    <div className="card interview-calendar-card">
      <div className="ic-header">
        <h2 className="ic-month-title">
          {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>

        <div className="ic-nav-controls">
          <button
            type="button"
            className="btn btn-secondary ic-nav-btn"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
          >
            ←
          </button>
          <button
            type="button"
            className="btn btn-secondary ic-nav-btn"
            onClick={() => setCurrentMonth(new Date())}
          >
            Today
          </button>
          <button
            type="button"
            className="btn btn-secondary ic-nav-btn"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
          >
            →
          </button>
        </div>
      </div>

      <div className="ic-legend" aria-label="Interview status legend">
        <span className="ic-legend-item">
          <span className="ic-legend-dot upcoming" aria-hidden="true" />
          Upcoming
        </span>
        <span className="ic-legend-item">
          <span className="ic-legend-dot completed" aria-hidden="true" />
          Completed / Passed
        </span>
        <span className="ic-legend-item">
          <span className="ic-legend-dot past" aria-hidden="true" />
          Past
        </span>
        <span className="ic-legend-item">
          <span className="ic-legend-dot cancelled" aria-hidden="true" />
          Cancelled
        </span>
      </div>

      <div className="ic-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="ic-weekday">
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
              role="button"
              tabIndex={0}
              className={`ic-cell ${!isCurrentMonth ? 'outside' : ''} ${dayEvents.length > 0 ? 'has-events' : ''}`}
              onClick={() => handleCellClick(dateKey, dayEvents)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCellClick(dateKey, dayEvents);
                }
              }}
              aria-label={`${formatInterviewDate(dateKey)}${dayEvents.length > 0 ? `, ${dayEvents.length} interview${dayEvents.length > 1 ? 's' : ''}` : ''}`}
              title={
                dayEvents.length > 0
                  ? `${dayEvents.length} interview${dayEvents.length > 1 ? 's' : ''}`
                  : 'Click to schedule an interview'
              }
            >
              <div className="ic-cell-top">
                <span className={`ic-day-num ${isToday ? 'today' : ''}`}>
                  {date.getDate()}
                </span>
              </div>

              {/* Desktop / Tablet event chips */}
              <div className="ic-desktop-events">
                {dayEvents.map(event => {
                  const colors = getEventStyle(event);
                  const time = formatInterviewTime(event.interviewTime);

                  return (
                    <button
                      key={event.id}
                      type="button"
                      className="ic-event-chip"
                      onClick={e => {
                        e.stopPropagation();
                        onEventClick(event);
                      }}
                      title={`${event.company} - ${event.interviewType}${time ? ` - ${time}` : ''}`}
                      style={{
                        borderLeft: `3px solid ${colors.border}`,
                        background: colors.background,
                        color: colors.color,
                      }}
                    >
                      <div className="ic-event-chip-company">{event.company}</div>
                      <div className="ic-event-chip-type">{event.interviewType}</div>
                      {time && <div className="ic-event-chip-time">{time}</div>}
                    </button>
                  );
                })}
              </div>

              {/* Mobile compact coloured dots */}
              {dayEvents.length > 0 && (
                <div className="ic-mobile-dots" aria-hidden="true">
                  {dayEvents.slice(0, 3).map(event => {
                    const colors = getEventStyle(event);
                    return (
                      <span
                        key={event.id}
                        className="ic-dot"
                        style={{ background: colors.border }}
                      />
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <span className="ic-more-badge">+{dayEvents.length - 3}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {events.length === 0 && (
        <p className="ic-empty-note">No interviews scheduled yet.</p>
      )}
    </div>
  );
}
