import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Calendar,
  CalendarPlus,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import JobFormSections from './JobFormSections';
import InterviewFormSections from './InterviewFormSections';
import {
  STATUS_OPTIONS,
  isValidUrl,
  parseJobToForm,
  serializeJobPayload,
  todayISO,
  toInputDate,
  validateJobForm,
} from '../utils/jobFormUtils';
import {
  createInitialInterviewForm,
  formatInterviewDate,
  formatInterviewTime,
  isHttpUrl,
  parseInterviewToForm,
  serializeInterviewPayload,
  validateInterviewForm,
} from '../utils/interviewFormUtils';
import './CalendarEventModal.css';

function cleanText(value) {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  if (!str || str === 'undefined' || str === 'null') return '';
  return str;
}

function formatDisplayDate(value) {
  const key = toInputDate(value);
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return '—';
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function safeFormatTime(value) {
  const cleaned = cleanText(value);
  if (!cleaned) return '—';
  const formatted = formatInterviewTime(cleaned);
  if (!formatted || formatted === 'Invalid Date') return cleaned;
  return formatted;
}

function getEventKind(event) {
  if (!event) return 'job';
  if (event.type === 'interview') return 'interview';
  return 'job';
}

function getEventTypeLabel(event) {
  if (!event) return 'Event';
  switch (event.type) {
    case 'interview':
      return 'Interview Event';
    case 'followup':
      return 'Follow-up Event';
    case 'wishlist':
      return 'Saved Job Event';
    case 'application':
    default:
      return 'Job Application';
  }
}

export default function CalendarEventModal({
  event,
  jobs = [],
  interviews = [],
  onClose,
  onStatusChange,
  onUpdateJob,
  onUpdateInterview,
  onScheduleInterview,
  onDeleteJob,
  onDeleteInterview,
  onViewDetails,
  statusSaving = false,
}) {
  const [mode, setMode] = useState('details'); // 'details' | 'edit-job' | 'edit-interview' | 'schedule-interview'
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [jobForm, setJobForm] = useState(null);
  const [interviewForm, setInterviewForm] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const inFlightRef = useRef(false);

  const eventKind = getEventKind(event);
  const isInterview = eventKind === 'interview';

  const linkedJobId = useMemo(() => {
    if (!event) return null;
    if (isInterview) {
      return event.details?.job_id || event.jobId || null;
    }
    return event.jobId || event.details?.id || null;
  }, [event, isInterview]);

  const linkedJob = useMemo(() => {
    if (!linkedJobId) return null;
    return jobs.find(j => String(j.id) === String(linkedJobId)) || null;
  }, [jobs, linkedJobId]);

  const rawJob = useMemo(() => {
    if (!event) return null;
    if (!isInterview) {
      return linkedJob || event.details || null;
    }
    return linkedJob || null;
  }, [event, isInterview, linkedJob]);

  const rawInterview = useMemo(() => {
    if (!event || !isInterview) return null;
    const id = event.interviewId || event.details?.id;
    return (
      interviews.find(item => String(item.id) === String(id)) ||
      event.details ||
      null
    );
  }, [event, isInterview, interviews]);

  const parsedJob = useMemo(
    () => (rawJob ? parseJobToForm(rawJob) : null),
    [rawJob]
  );

  const parsedInterview = useMemo(
    () => (rawInterview ? parseInterviewToForm(rawInterview) : null),
    [rawInterview]
  );

  // Reset local modal state whenever a different event is opened
  useEffect(() => {
    setMode('details');
    setConfirmDelete(false);
    setJobForm(null);
    setInterviewForm(null);
    setFormErrors({});
    setActionError('');
    setSaving(false);
    setDeleting(false);
    inFlightRef.current = false;
  }, [event?.id]);

  // Escape key closes confirmation dialog first, or closes modal
  useEffect(() => {
    if (!event) return undefined;

    function handleKeyDown(e) {
      if (e.key !== 'Escape') return;
      if (saving || deleting) return;
      if (confirmDelete) {
        setConfirmDelete(false);
        return;
      }
      if (mode !== 'details') {
        setMode('details');
        setFormErrors({});
        setActionError('');
        return;
      }
      onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, confirmDelete, mode, saving, deleting, onClose]);

  if (!event) return null;

  const companyName = cleanText(
    isInterview
      ? rawInterview?.company_name || rawJob?.company_name || event.title
      : rawJob?.company_name || event.title
  ) || 'Unknown Company';

  const jobTitle = cleanText(
    isInterview
      ? rawInterview?.job_title || rawJob?.job_title || event.subtitle
      : rawJob?.job_title || event.subtitle
  ) || 'Untitled Role';

  const currentJobStatus =
    cleanText(rawJob?.status || event.status) || 'Applied';

  const interviewResult =
    cleanText(rawInterview?.result) || 'Scheduled';

  const statusPillClass = isInterview
    ? `result-${interviewResult.toLowerCase().replace(/\s+/g, '-')}`
    : `status-${currentJobStatus.toLowerCase().replace(/\s+/g, '-')}`;

  const statusBadgeText = isInterview
    ? interviewResult
    : currentJobStatus === 'Wishlist'
      ? 'Saved Jobs'
      : currentJobStatus;

  const avatarText = companyName.slice(0, 2).toUpperCase();

  function openEditForm() {
    setFormErrors({});
    setActionError('');
    if (isInterview && rawInterview) {
      setInterviewForm(parseInterviewToForm(rawInterview));
      setMode('edit-interview');
    } else if (rawJob) {
      setJobForm(parseJobToForm(rawJob));
      setMode('edit-job');
    }
  }

  function openScheduleInterviewForm() {
    if (!linkedJobId) return;
    setFormErrors({});
    setActionError('');
    setInterviewForm(
      createInitialInterviewForm({
        job_id: String(linkedJobId),
        interview_date: toInputDate(event.date) || todayISO(),
      })
    );
    setMode('schedule-interview');
  }

  function handleJobFieldChange(e) {
    const { name, value } = e.target;
    setJobForm(prev => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
    setActionError('');
  }

  function handleInterviewFieldChange(e) {
    const { name, value } = e.target;
    setInterviewForm(prev => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
    setActionError('');
  }

  async function handleSaveJob(e) {
    e.preventDefault();
    if (saving || inFlightRef.current || !linkedJobId || !jobForm) return;

    const errs = validateJobForm(jobForm);
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    inFlightRef.current = true;
    setSaving(true);
    setActionError('');

    try {
      const payload = serializeJobPayload(jobForm);
      const res = await onUpdateJob(linkedJobId, payload);
      if (res?.success) {
        setMode('details');
      } else {
        setActionError(res?.message || 'Failed to update job application.');
      }
    } finally {
      setSaving(false);
      inFlightRef.current = false;
    }
  }

  async function handleSaveInterview(e) {
    e.preventDefault();
    if (saving || inFlightRef.current || !interviewForm) return;

    const editId = mode === 'edit-interview' ? rawInterview?.id : null;
    const errs = validateInterviewForm(interviewForm, interviews, editId);
    setFormErrors(errs);
    if (errs.duplicate) {
      setActionError(errs.duplicate);
      return;
    }
    if (Object.keys(errs).length > 0) return;

    inFlightRef.current = true;
    setSaving(true);
    setActionError('');

    try {
      const payload = serializeInterviewPayload(interviewForm);
      const res =
        mode === 'edit-interview'
          ? await onUpdateInterview(rawInterview.id, payload)
          : await onScheduleInterview(payload);

      if (res?.success) {
        setMode('details');
      } else {
        setActionError(
          res?.message ||
            (mode === 'edit-interview'
              ? 'Failed to update interview.'
              : 'Failed to schedule interview.')
        );
      }
    } finally {
      setSaving(false);
      inFlightRef.current = false;
    }
  }

  async function handleStatusSelect(e) {
    const nextStatus = e.target.value;
    if (!linkedJobId || nextStatus === currentJobStatus || statusSaving || inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    setActionError('');
    try {
      const res = await onStatusChange(linkedJobId, nextStatus);
      if (!res?.success) {
        setActionError(res?.message || 'Failed to update status.');
      }
    } finally {
      inFlightRef.current = false;
    }
  }

  async function handleConfirmDelete() {
    if (deleting || inFlightRef.current) return;
    inFlightRef.current = true;
    setDeleting(true);
    setActionError('');

    try {
      const res = isInterview
        ? await onDeleteInterview(rawInterview?.id || event.interviewId)
        : await onDeleteJob(linkedJobId);

      if (res?.success) {
        setConfirmDelete(false);
        onClose();
      } else {
        setConfirmDelete(false);
        setActionError(res?.message || 'Failed to delete event.');
      }
    } finally {
      setDeleting(false);
      inFlightRef.current = false;
    }
  }

  const jobLink = cleanText(rawJob?.job_link);
  const jobUrlIsValid = jobLink && isValidUrl(jobLink);

  const interviewLocation = cleanText(parsedInterview?.interview_location);
  const interviewLocationIsUrl = interviewLocation && isHttpUrl(interviewLocation);
  const interviewerEmail = cleanText(parsedInterview?.interviewer_email);

  const modalTitleText =
    mode === 'edit-job'
      ? `Edit Application — ${companyName}`
      : mode === 'edit-interview'
        ? `Edit Interview — ${companyName}`
        : mode === 'schedule-interview'
          ? `Schedule Interview — ${companyName}`
          : jobTitle;

  const modalSubtitleText =
    mode === 'details'
      ? companyName
      : mode === 'schedule-interview'
        ? `Linked to ${jobTitle}`
        : jobTitle;

  return (
    <div
      className="cem-overlay"
      onClick={() => {
        if (!saving && !deleting && !confirmDelete) onClose();
      }}
    >
      <div
        className="cem-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cem-modal-title"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <header className="cem-header">
          <div className="cem-header-left">
            <div className={`cem-avatar ${event.type || 'application'}`} aria-hidden="true">
              {avatarText}
            </div>
            <div className="cem-title-block">
              <div className="cem-type-row">
                <span className={`cem-type-pill ${event.type || 'application'}`}>
                  {getEventTypeLabel(event)}
                </span>
                <span className={`cem-status-pill ${statusPillClass}`}>
                  {statusBadgeText}
                </span>
              </div>
              <h2 id="cem-modal-title" className="cem-title">
                {modalTitleText}
              </h2>
              <p className="cem-subtitle">{modalSubtitleText}</p>
            </div>
          </div>

          <div className="cem-header-right">
            <button
              type="button"
              className="cem-icon-btn"
              onClick={onClose}
              disabled={saving || deleting}
              aria-label="Close modal"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="cem-body">
          {actionError && (
            <div className="cem-alert cem-alert-error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{actionError}</span>
            </div>
          )}

          {mode !== 'details' && (
            <div className="cem-subform-header">
              <button
                type="button"
                className="cem-back-btn"
                onClick={() => {
                  setMode('details');
                  setFormErrors({});
                  setActionError('');
                }}
                disabled={saving}
              >
                <ArrowLeft size={15} />
                <span>Back to Event Details</span>
              </button>
            </div>
          )}

          {mode === 'edit-job' && jobForm && (
            <JobFormSections
              form={jobForm}
              errors={formErrors}
              onChange={handleJobFieldChange}
              onSubmit={handleSaveJob}
              onCancel={() => {
                setMode('details');
                setFormErrors({});
                setActionError('');
              }}
              saving={saving}
              submitLabel="Save Changes"
              savingLabel="Saving..."
            />
          )}

          {(mode === 'edit-interview' || mode === 'schedule-interview') && interviewForm && (
            <InterviewFormSections
              form={interviewForm}
              jobs={jobs}
              errors={formErrors}
              onChange={handleInterviewFieldChange}
              onSubmit={handleSaveInterview}
              onCancel={() => {
                setMode('details');
                setFormErrors({});
                setActionError('');
              }}
              saving={saving}
              submitLabel={
                mode === 'edit-interview' ? 'Save Interview' : 'Schedule Interview'
              }
              savingLabel={mode === 'edit-interview' ? 'Saving...' : 'Scheduling...'}
              lockJob={mode === 'schedule-interview'}
              lockedCompany={companyName}
              lockedPosition={jobTitle}
            />
          )}

          {mode === 'details' && !isInterview && (
            <>
              <section className="cem-section" aria-label="Job application overview">
                <h3 className="cem-section-title">
                  <Briefcase size={14} aria-hidden="true" />
                  <span>Application Overview</span>
                </h3>
                <div className="cem-grid">
                  <div className="cem-field">
                    <span className="cem-label">Job Title</span>
                    <span className="cem-value">{jobTitle}</span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Company Name</span>
                    <span className="cem-value">{companyName}</span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Application Date</span>
                    <span className="cem-value">
                      {formatDisplayDate(rawJob?.application_date || event.date)}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Current Status</span>
                    <span className="cem-value">
                      {currentJobStatus === 'Wishlist' ? 'Saved Jobs' : currentJobStatus}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Location</span>
                    <span className={`cem-value ${!cleanText(rawJob?.location) ? 'muted' : ''}`}>
                      {cleanText(rawJob?.location) || 'Not specified'}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Follow-up Date</span>
                    <span className={`cem-value ${!rawJob?.follow_up_date ? 'muted' : ''}`}>
                      {rawJob?.follow_up_date ? formatDisplayDate(rawJob.follow_up_date) : 'Not scheduled'}
                    </span>
                  </div>
                  <div className="cem-field full">
                    <span className="cem-label">Job URL</span>
                    {jobUrlIsValid ? (
                      <a
                        href={jobLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cem-link"
                      >
                        <span>{jobLink}</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    ) : (
                      <span className={`cem-value ${!jobLink ? 'muted' : ''}`}>
                        {jobLink || 'Not provided'}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              <section className="cem-section" aria-label="Job description and notes">
                <h3 className="cem-section-title">
                  <FileText size={14} aria-hidden="true" />
                  <span>Description &amp; Notes</span>
                </h3>
                <div className="cem-grid">
                  <div className="cem-field full">
                    <span className="cem-label">Job Description</span>
                    {cleanText(parsedJob?.job_description) ? (
                      <div className="cem-value-pre">
                        {cleanText(parsedJob.job_description)}
                      </div>
                    ) : (
                      <span className="cem-value muted">No job description added</span>
                    )}
                  </div>
                  <div className="cem-field full">
                    <span className="cem-label">Notes</span>
                    {cleanText(parsedJob?.notes) ? (
                      <div className="cem-value-pre">{cleanText(parsedJob.notes)}</div>
                    ) : (
                      <span className="cem-value muted">No notes added</span>
                    )}
                  </div>
                </div>
              </section>
            </>
          )}

          {mode === 'details' && isInterview && (
            <>
              <section className="cem-section" aria-label="Interview schedule details">
                <h3 className="cem-section-title">
                  <Calendar size={14} aria-hidden="true" />
                  <span>Interview Schedule</span>
                </h3>
                <div className="cem-grid">
                  <div className="cem-field">
                    <span className="cem-label">Job Title</span>
                    <span className="cem-value">{jobTitle}</span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Company Name</span>
                    <span className="cem-value">{companyName}</span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Interview Date</span>
                    <span className="cem-value">
                      {formatInterviewDate(rawInterview?.interview_date || event.date)}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Interview Type</span>
                    <span className="cem-value">
                      {cleanText(rawInterview?.interview_type) || '—'}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Start Time</span>
                    <span className="cem-value">
                      {safeFormatTime(parsedInterview?.start_time || rawInterview?.interview_time)}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">End Time</span>
                    <span className={`cem-value ${!cleanText(parsedInterview?.end_time) ? 'muted' : ''}`}>
                      {safeFormatTime(parsedInterview?.end_time)}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Interview Result</span>
                    <span className="cem-value">{interviewResult}</span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Interview Location or Meeting Link</span>
                    {interviewLocationIsUrl ? (
                      <a
                        href={interviewLocation}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cem-link"
                      >
                        <MapPin size={14} aria-hidden="true" />
                        <span>{interviewLocation}</span>
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    ) : (
                      <span className={`cem-value ${!interviewLocation ? 'muted' : ''}`}>
                        {interviewLocation || 'Not specified'}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              <section className="cem-section" aria-label="Interviewer details">
                <h3 className="cem-section-title">
                  <UserCheck size={14} aria-hidden="true" />
                  <span>Interviewer &amp; Notes</span>
                </h3>
                <div className="cem-grid">
                  <div className="cem-field">
                    <span className="cem-label">Interviewer Name</span>
                    <span className={`cem-value ${!cleanText(parsedInterview?.interviewer_name) ? 'muted' : ''}`}>
                      {cleanText(parsedInterview?.interviewer_name) || 'Not specified'}
                    </span>
                  </div>
                  <div className="cem-field">
                    <span className="cem-label">Interviewer Email</span>
                    {interviewerEmail ? (
                      <a href={`mailto:${interviewerEmail}`} className="cem-link">
                        <Mail size={14} aria-hidden="true" />
                        <span>{interviewerEmail}</span>
                      </a>
                    ) : (
                      <span className="cem-value muted">Not specified</span>
                    )}
                  </div>
                  <div className="cem-field full">
                    <span className="cem-label">Notes</span>
                    {cleanText(parsedInterview?.notes) ? (
                      <div className="cem-value-pre">{cleanText(parsedInterview.notes)}</div>
                    ) : (
                      <span className="cem-value muted">No notes added</span>
                    )}
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Linked Job Application Status Update */}
          {mode === 'details' && linkedJobId && (
            <div className="cem-status-bar">
              <div className="cem-status-bar-label">
                <strong>Change Application Status</strong>
                <span>Updates the linked job application status</span>
              </div>
              <div className="cem-status-control">
                <select
                  aria-label="Change linked job application status"
                  className="cem-select"
                  value={currentJobStatus}
                  disabled={statusSaving || saving || deleting}
                  onChange={handleStatusSelect}
                >
                  {STATUS_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {statusSaving && <span className="cem-saving-text">Updating...</span>}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {mode === 'details' && (
          <footer className="cem-footer">
            <div className="cem-actions-primary">
              <button
                type="button"
                className="cem-btn cem-btn-primary"
                onClick={openEditForm}
                disabled={saving || deleting}
              >
                <Pencil size={15} aria-hidden="true" />
                <span>Edit</span>
              </button>

              {linkedJobId && (
                <button
                  type="button"
                  className="cem-btn cem-btn-secondary"
                  onClick={openScheduleInterviewForm}
                  disabled={saving || deleting}
                >
                  <CalendarPlus size={15} aria-hidden="true" />
                  <span>Schedule Interview</span>
                </button>
              )}

              <button
                type="button"
                className="cem-btn cem-btn-outline"
                onClick={() => onViewDetails(event, linkedJob)}
                disabled={saving || deleting}
              >
                <ExternalLink size={15} aria-hidden="true" />
                <span>View Details</span>
              </button>
            </div>

            <div className="cem-actions-secondary">
              <button
                type="button"
                className="cem-btn cem-btn-danger"
                onClick={() => setConfirmDelete(true)}
                disabled={saving || deleting}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </footer>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div
          className="cem-confirm-backdrop"
          onClick={() => {
            if (!deleting) setConfirmDelete(false);
          }}
        >
          <div
            className="cem-confirm-box"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cem-confirm-title"
            aria-describedby="cem-confirm-desc"
            onClick={e => e.stopPropagation()}
          >
            <div className="cem-confirm-icon" aria-hidden="true">
              <Trash2 size={22} />
            </div>
            <h3 id="cem-confirm-title" className="cem-confirm-title">
              {isInterview ? 'Delete Interview?' : 'Delete Job Application?'}
            </h3>
            <p id="cem-confirm-desc" className="cem-confirm-desc">
              {isInterview
                ? `Are you sure you want to delete this interview for ${companyName} (${jobTitle})? This action cannot be undone.`
                : `Are you sure you want to delete the application for ${companyName} — ${jobTitle}? Any linked interviews may also be affected.`}
            </p>
            <div className="cem-confirm-actions">
              <button
                type="button"
                className="cem-btn cem-btn-secondary"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cem-btn cem-confirm-delete"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
