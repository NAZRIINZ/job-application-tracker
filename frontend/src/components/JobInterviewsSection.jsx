import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import API_URL from '../api';
import { ConfirmModal } from './Layout';
import InterviewFormSections from './InterviewFormSections';
import {
  createInitialInterviewForm,
  parseInterviewToForm,
  serializeInterviewPayload,
  validateInterviewForm,
  formatInterviewDate,
  formatInterviewTime,
  isHttpUrl,
  toInputDate,
} from '../utils/interviewFormUtils';
import {
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  User,
  X,
} from 'lucide-react';
import './JobInterviewsSection.css';

const RESULT_BADGE_MAP = {
  Scheduled: 'badge badge-applied',
  Completed: 'badge badge-wishlist',
  Passed: 'badge badge-offer',
  Failed: 'badge badge-rejected',
  Cancelled: 'badge badge-interview',
};

export default function JobInterviewsSection({
  jobId,
  companyName,
  jobTitle,
  jobStatus,
  openAddSignal = 0,
  onInterviewsCountChange,
}) {
  const { getAuthHeaders } = useAuth();

  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Inline Add / Edit Interview Round state
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(() =>
    createInitialInterviewForm({ job_id: String(jobId) })
  );
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete modal
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, label: '' });
  const [deleting, setDeleting] = useState(false);

  const fetchJobInterviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/interviews`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        const linked = (data.data || [])
          .filter(item => String(item.job_id) === String(jobId))
          .sort((a, b) => {
            const dateA = `${toInputDate(a.interview_date)}T${a.interview_time || '00:00'}`;
            const dateB = `${toInputDate(b.interview_date)}T${b.interview_time || '00:00'}`;
            return dateA.localeCompare(dateB);
          });
        setInterviews(linked);
      } else {
        setError(data.message || 'Failed to load interviews.');
      }
    } catch {
      setError('Cannot connect to server.');
    } finally {
      setLoading(false);
    }
  }, [jobId, getAuthHeaders]);

  useEffect(() => {
    fetchJobInterviews();
  }, [fetchJobInterviews]);

  useEffect(() => {
    onInterviewsCountChange?.(interviews.length);
  }, [interviews.length, onInterviewsCountChange]);

  // Open inline add form when triggered from ApplicationProgressTracker
  useEffect(() => {
    if (openAddSignal > 0) {
      setForm(createInitialInterviewForm({ job_id: String(jobId) }));
      setFormErrors({});
      setFormError('');
      setEditId(null);
      setShowForm(true);
    }
  }, [openAddSignal, jobId]);

  function openAddRound() {
    setForm(createInitialInterviewForm({ job_id: String(jobId) }));
    setFormErrors({});
    setFormError('');
    setEditId(null);
    setShowForm(true);
  }

  function openEditRound(interview) {
    setForm(parseInterviewToForm(interview));
    setFormErrors({});
    setFormError('');
    setEditId(interview.id);
    setShowForm(true);
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
    setFormError('');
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
      const url = editId
        ? `${API_URL}/api/interviews/${editId}`
        : `${API_URL}/api/interviews`;
      const method = editId ? 'PUT' : 'POST';
      const payload = serializeInterviewPayload({
        ...form,
        job_id: String(jobId),
      });

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setShowForm(false);
        setEditId(null);
        fetchJobInterviews();
      } else {
        setFormError(data.message || 'Failed to save interview round.');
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
        fetchJobInterviews();
      } else {
        alert(data.message || 'Delete failed.');
      }
    } catch {
      alert('Server error.');
    } finally {
      setDeleting(false);
    }
  }

  // Only show if status is Interview, or if this job already has interviews, or form is open
  if (jobStatus !== 'Interview' && interviews.length === 0 && !showForm) {
    return null;
  }

  return (
    <section
      id="job-interviews-section"
      className="job-interviews-card"
      aria-labelledby="job-interviews-heading"
    >
      <div className="job-interviews-header">
        <div>
          <h2 id="job-interviews-heading" className="job-interviews-title">
            Interview Rounds ({interviews.length})
          </h2>
          <p className="job-interviews-subtitle">
            Timeline of interview rounds for {companyName} — {jobTitle}
          </p>
        </div>

        {!showForm && jobStatus === 'Interview' && interviews.length === 0 && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openAddRound}
          >
            <CalendarPlus size={15} />
            <span>Add Interview Round</span>
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <div className="job-interview-inline-form">
          <div className="job-interview-inline-header">
            <h3>{editId ? 'Edit Interview Round' : 'Schedule Interview Round'}</h3>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setShowForm(false)}
              title="Close interview form"
            >
              <X size={16} />
            </button>
          </div>

          {formError && (
            <div className="alert alert-danger" role="alert">
              <AlertTriangle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <InterviewFormSections
            form={form}
            errors={formErrors}
            onChange={handleChange}
            onSubmit={handleSave}
            onCancel={() => setShowForm(false)}
            saving={saving}
            submitLabel={editId ? 'Update Round' : 'Save Interview Round'}
            savingLabel="Saving..."
            lockJob
            lockedCompany={companyName}
            lockedPosition={jobTitle}
          />
        </div>
      )}

      {!loading && interviews.length === 0 && !showForm && (
        <div className="job-interviews-empty">
          <p>No interview rounds scheduled for this application yet.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={openAddRound}
          >
            <CalendarPlus size={15} />
            <span>Schedule First Round</span>
          </button>
        </div>
      )}

      {interviews.length > 0 && (
        <ol className="job-interview-timeline">
          {interviews.map((interview, index) => {
            const parsed = parseInterviewToForm(interview);
            const startLabel = formatInterviewTime(parsed.start_time);
            const endLabel = formatInterviewTime(parsed.end_time);
            const timeRange =
              startLabel && endLabel
                ? `${startLabel} – ${endLabel}`
                : startLabel || 'Time not set';
            const isUrl = isHttpUrl(parsed.interview_location);

            return (
              <li key={interview.id} className="job-interview-timeline-item">
                <span className="job-interview-round-dot" aria-hidden="true">
                  {index + 1}
                </span>

                <div className="job-interview-timeline-card">
                  <div className="job-interview-timeline-top">
                    <div className="job-interview-badges">
                      <span className="job-interview-round-label">
                        Round {index + 1}
                      </span>
                      <span className="badge badge-indigo">
                        {parsed.interview_type}
                      </span>
                      <span
                        className={
                          RESULT_BADGE_MAP[parsed.result] || 'badge badge-applied'
                        }
                      >
                        {parsed.result}
                      </span>
                    </div>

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
                        title="Edit round"
                        onClick={() => openEditRound(interview)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        title="Delete round"
                        onClick={() =>
                          setDeleteModal({
                            open: true,
                            id: interview.id,
                            label: `Round ${index + 1} (${parsed.interview_type})`,
                          })
                        }
                        style={{ color: '#ef4444' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="job-interview-meta">
                    <span>
                      <CalendarDays size={14} />
                      {formatInterviewDate(parsed.interview_date)}
                    </span>
                    <span>
                      <Clock size={14} />
                      {timeRange}
                    </span>
                    {parsed.interviewer_name && (
                      <span>
                        <User size={14} />
                        {parsed.interviewer_name}
                      </span>
                    )}
                    {parsed.interviewer_email && (
                      <span>
                        <Mail size={14} />
                        {parsed.interviewer_email}
                      </span>
                    )}
                    {parsed.interview_location && !isUrl && (
                      <span>
                        <MapPin size={14} />
                        {parsed.interview_location}
                      </span>
                    )}
                  </div>

                  {parsed.notes && (
                    <p className="job-interview-notes">{parsed.notes}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <ConfirmModal
        isOpen={deleteModal.open}
        title="Delete Interview Round"
        description={`Are you sure you want to delete "${deleteModal.label}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteModal({ open: false, id: null, label: '' })}
        loading={deleting}
      />
    </section>
  );
}
