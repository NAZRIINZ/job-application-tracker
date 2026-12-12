import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Briefcase,
  Calendar,
  ChevronDown,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Pencil,
  Trash2,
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
  initialMode = 'details',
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
  const [canScrollDown, setCanScrollDown] = useState(false);

  const inFlightRef = useRef(false);
  const bodyRef = useRef(null);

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

  const interviewRoundLabel = useMemo(() => {
    if (!isInterview || !rawInterview || !linkedJobId) return '';
    const linked = interviews
      .filter(item => String(item.job_id) === String(linkedJobId))
      .sort((a, b) => {
        const dateA = `${toInputDate(a.interview_date)}T${a.interview_time || '00:00'}`;
        const dateB = `${toInputDate(b.interview_date)}T${b.interview_time || '00:00'}`;
        return dateA.localeCompare(dateB);
      });
    const idx = linked.findIndex(item => String(item.id) === String(rawInterview.id));
    return idx >= 0 ? `Round ${idx + 1}` : '';
  }, [isInterview, rawInterview, linkedJobId, interviews]);

  // Reset local modal state whenever a different event is opened
  useEffect(() => {
    setConfirmDelete(false);
    setFormErrors({});
    setActionError('');
    setSaving(false);
    setDeleting(false);
    inFlightRef.current = false;
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }

    if (event && initialMode === 'edit') {
      if (isInterview && rawInterview) {
        setJobForm(null);
        setInterviewForm(parseInterviewToForm(rawInterview));
        setMode('edit-interview');
        return;
      }
      if (rawJob) {
        setInterviewForm(null);
        setJobForm(parseJobToForm(rawJob));
        setMode('edit-job');
        return;
      }
    }

    setJobForm(null);
    setInterviewForm(null);
    setMode('details');
  }, [event?.id, initialMode]);

  // Lock background page scroll while modal is open and restore original scroll state on close/unmount
  const isOpen = Boolean(event);
  useEffect(() => {
    if (!isOpen) return undefined;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlScrollBehavior = html.style.scrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyWidth = body.style.width;
    const prevBodyPaddingRight = body.style.paddingRight;

    const scrollbarWidth = window.innerWidth - html.clientWidth;
    if (scrollbarWidth > 0) {
      const computedPaddingRight = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
    }

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.width = prevBodyWidth;
      body.style.paddingRight = prevBodyPaddingRight;

      html.style.scrollBehavior = 'auto';
      window.scrollTo(0, scrollY);
      html.style.scrollBehavior = prevHtmlScrollBehavior;
    };
  }, [isOpen]);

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

  const jobLink = cleanText(rawJob?.job_link);
  const jobUrlIsValid = jobLink && isValidUrl(jobLink);

  const interviewLocation = cleanText(parsedInterview?.interview_location);
  const interviewLocationIsUrl = interviewLocation && isHttpUrl(interviewLocation);
  const interviewerEmail = cleanText(parsedInterview?.interviewer_email);

  const detailInfoItems = useMemo(() => {
    if (!event) return [];

    if (!isInterview) {
      const appDateRaw = rawJob?.application_date || event?.date;
      const appDateFormatted = appDateRaw ? formatDisplayDate(appDateRaw) : '—';
      const followUpRaw = rawJob?.follow_up_date;
      const followUpFormatted = followUpRaw ? formatDisplayDate(followUpRaw) : '—';

      return [
        {
          label: 'Applied Date',
          value: appDateFormatted !== '—' ? appDateFormatted : '',
          icon: Calendar,
        },
        {
          label: 'Follow-up Date',
          value: followUpFormatted !== '—' ? followUpFormatted : '',
          icon: Calendar,
        },
        {
          label: 'Location',
          value: cleanText(parsedJob?.location || rawJob?.location),
          icon: MapPin,
        },
        {
          label: 'Salary',
          value: cleanText(parsedJob?.salary || rawJob?.salary),
          icon: Banknote,
        },
        {
          label: 'Job Type',
          value: cleanText(parsedJob?.job_type || rawJob?.job_type),
        },
        {
          label: 'Work Mode',
          value: cleanText(parsedJob?.work_mode || rawJob?.work_mode),
        },
      ].filter(item => cleanText(item.value) !== '');
    }

    const intDateRaw = rawInterview?.interview_date || event?.date;
    const intDateFormatted = cleanText(intDateRaw) ? formatInterviewDate(intDateRaw) : '';
    const startTimeRaw = cleanText(parsedInterview?.start_time || rawInterview?.interview_time);
    const startTimeFormatted = startTimeRaw ? safeFormatTime(startTimeRaw) : '';
    const endTimeRaw = cleanText(parsedInterview?.end_time);
    const endTimeFormatted = endTimeRaw ? safeFormatTime(endTimeRaw) : '';

    return [
      {
        label: 'Event Date',
        value: intDateFormatted && intDateFormatted !== '—' ? intDateFormatted : '',
        icon: Calendar,
      },
      {
        label: 'Interview Round',
        value: interviewRoundLabel,
      },
      {
        label: 'Interview Type',
        value: cleanText(rawInterview?.interview_type),
      },
      {
        label: 'Interview Status',
        value: cleanText(rawInterview?.result),
      },
      {
        label: 'Start Time',
        value: startTimeFormatted && startTimeFormatted !== '—' ? startTimeFormatted : '',
        icon: Clock,
      },
      {
        label: 'End Time',
        value: endTimeFormatted && endTimeFormatted !== '—' ? endTimeFormatted : '',
        icon: Clock,
      },
      {
        label: 'Location',
        value: interviewLocation,
        href: interviewLocationIsUrl ? interviewLocation : '',
        icon: MapPin,
      },
      {
        label: 'Interviewer',
        value: cleanText(parsedInterview?.interviewer_name),
      },
      {
        label: 'Interviewer Email',
        value: interviewerEmail,
        href: interviewerEmail ? `mailto:${interviewerEmail}` : '',
        isMail: Boolean(interviewerEmail),
        icon: Mail,
      },
    ].filter(item => cleanText(item.value) !== '');
  }, [
    event,
    isInterview,
    rawJob,
    parsedJob,
    rawInterview,
    parsedInterview,
    interviewRoundLabel,
    interviewLocation,
    interviewLocationIsUrl,
    interviewerEmail,
  ]);

  const detailTextSections = useMemo(() => {
    if (!event) return [];

    if (!isInterview) {
      return [
        { label: 'Job Description', value: cleanText(parsedJob?.job_description) },
        { label: 'Notes', value: cleanText(parsedJob?.notes) },
        { label: 'Additional Details', value: cleanText(parsedJob?.additional_details) },
      ].filter(section => section.value !== '');
    }

    return [
      { label: 'Notes', value: cleanText(parsedInterview?.notes) },
    ].filter(section => section.value !== '');
  }, [event, isInterview, parsedJob, parsedInterview]);

  // Track whether more content exists below the visible modal body area
  useEffect(() => {
    const el = bodyRef.current;
    if (!isOpen || !el) {
      setCanScrollDown(false);
      return undefined;
    }

    const updateScrollIndicator = () => {
      const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
      setCanScrollDown(remaining > 8);
    };

    updateScrollIndicator();

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateScrollIndicator);
      resizeObserver.observe(el);
    }
    window.addEventListener('resize', updateScrollIndicator);

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', updateScrollIndicator);
    };
  }, [isOpen, event?.id, mode, detailInfoItems, detailTextSections]);

  const hasScheduledInterview = useMemo(() => {
    if (!event) return false;
    if (isInterview) return true;
    if (!linkedJobId) return false;
    return interviews.some(iv => String(iv.job_id) === String(linkedJobId));
  }, [event, isInterview, linkedJobId, interviews]);

  const eventDateText = useMemo(() => {
    if (!event) return '';
    const rawDate = isInterview
      ? rawInterview?.interview_date || event.date
      : rawJob?.application_date || event.date;
    const formatted = rawDate ? formatDisplayDate(rawDate) : '';
    return formatted && formatted !== '—' ? formatted : '';
  }, [event, isInterview, rawInterview, rawJob]);

  const eventTimeText = useMemo(() => {
    if (!event || !isInterview) return '';
    const startRaw = cleanText(parsedInterview?.start_time || rawInterview?.interview_time);
    const startFmt = startRaw ? safeFormatTime(startRaw) : '';
    const endRaw = cleanText(parsedInterview?.end_time);
    const endFmt = endRaw ? safeFormatTime(endRaw) : '';
    if (startFmt && endFmt) return `${startFmt} – ${endFmt}`;
    return startFmt || '';
  }, [event, isInterview, parsedInterview, rawInterview]);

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

  const showScheduleInterview =
    Boolean(linkedJobId) &&
    currentJobStatus === 'Interview' &&
    !hasScheduledInterview;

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

  function handleScrollDown() {
    const el = bodyRef.current;
    if (!el) return;
    const step = Math.max(140, Math.round(el.clientHeight * 0.72));
    el.scrollBy({ top: step, behavior: 'smooth' });
  }

  const modalTitleText =
    mode === 'edit-job'
      ? `Edit Application — ${companyName}`
      : mode === 'edit-interview'
        ? `Edit Interview — ${companyName}`
        : mode === 'schedule-interview'
          ? `Schedule Interview — ${companyName}`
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
          <h2 id="cem-modal-title" className="cem-title">
            {modalTitleText}
          </h2>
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
        </header>

        {/* Body */}
        <div className="cem-body-wrapper">
          <div
            ref={bodyRef}
            className="cem-body"
            onScroll={e => {
              const el = e.currentTarget;
              const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
              setCanScrollDown(remaining > 8);
            }}
          >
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

          {mode === 'details' && (
            <>
              <div className="cem-body-actions">
                <button
                  type="button"
                  className="cem-action-icon-btn"
                  onClick={openEditForm}
                  disabled={saving || deleting}
                  title={isInterview ? 'Edit Interview' : 'Edit Application'}
                  aria-label={isInterview ? 'Edit Interview' : 'Edit Application'}
                >
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="cem-action-icon-btn cem-action-icon-btn--danger"
                  onClick={() => setConfirmDelete(true)}
                  disabled={saving || deleting}
                  title={isInterview ? 'Delete Interview' : 'Delete Application'}
                  aria-label={isInterview ? 'Delete Interview' : 'Delete Application'}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="cem-columns">
                <div className="cem-col">
                  <div className="cem-info-item">
                    <span className="cem-info-label">Company Name</span>
                    <span className="cem-info-value">{companyName}</span>
                  </div>
                  <div className="cem-info-item">
                    <span className="cem-info-label">Event Type</span>
                    <span className="cem-info-value">{getEventTypeLabel(event)}</span>
                  </div>
                  {eventDateText && (
                    <div className="cem-info-item">
                      <span className="cem-info-label">Event Date</span>
                      <span className="cem-info-value">{eventDateText}</span>
                    </div>
                  )}
                  {isInterview ? (
                    cleanText(rawInterview?.interview_type) && (
                      <div className="cem-info-item">
                        <span className="cem-info-label">Interview Type</span>
                        <span className="cem-info-value">{cleanText(rawInterview?.interview_type)}</span>
                      </div>
                    )
                  ) : (
                    cleanText(parsedJob?.location || rawJob?.location) && (
                      <div className="cem-info-item">
                        <span className="cem-info-label">Location</span>
                        <span className="cem-info-value">{cleanText(parsedJob?.location || rawJob?.location)}</span>
                      </div>
                    )
                  )}
                </div>

                <div className="cem-col">
                  <div className="cem-info-item">
                    <span className="cem-info-label">Job Position</span>
                    <span className="cem-info-value">{jobTitle}</span>
                  </div>
                  <div className="cem-info-item">
                    <span className="cem-info-label">Event Status</span>
                    <span className="cem-info-badge">
                      <span className={`cem-status-pill ${statusPillClass}`}>
                        {statusBadgeText}
                      </span>
                    </span>
                  </div>
                  {isInterview ? (
                    interviewRoundLabel && (
                      <div className="cem-info-item">
                        <span className="cem-info-label">Interview Round</span>
                        <span className="cem-info-value">{interviewRoundLabel}</span>
                      </div>
                    )
                  ) : (
                    cleanText(parsedJob?.job_type || rawJob?.job_type) && (
                      <div className="cem-info-item">
                        <span className="cem-info-label">Job Type</span>
                        <span className="cem-info-value">{cleanText(parsedJob?.job_type || rawJob?.job_type)}</span>
                      </div>
                    )
                  )}
                  {isInterview ? (
                    eventTimeText && (
                      <div className="cem-info-item">
                        <span className="cem-info-label">Interview Time</span>
                        <span className="cem-info-value">{eventTimeText}</span>
                      </div>
                    )
                  ) : (
                    cleanText(parsedJob?.salary || rawJob?.salary) && (
                      <div className="cem-info-item">
                        <span className="cem-info-label">Salary</span>
                        <span className="cem-info-value">{cleanText(parsedJob?.salary || rawJob?.salary)}</span>
                      </div>
                    )
                  )}
                </div>
              </div>

              {(isInterview || showScheduleInterview) && (
                <div className="cem-interview-card">
                  <div className="cem-interview-card-info">
                    <span className="cem-interview-card-kicker">
                      {isInterview
                        ? `Scheduled Interview · ${cleanText(rawInterview?.interview_type) || 'Interview'}`
                        : 'Interview Stage Active'}
                    </span>
                    <span className="cem-interview-card-date">
                      <Calendar size={14} aria-hidden="true" />
                      <span>
                        {isInterview
                          ? `${eventDateText || 'Scheduled'}${eventTimeText ? ` · ${eventTimeText}` : ''}`
                          : 'Schedule an interview round for this application'}
                      </span>
                    </span>
                  </div>
                  <div className="cem-interview-card-actions">
                    {isInterview ? (
                      <button
                        type="button"
                        className="cem-btn cem-btn-primary cem-compact-btn"
                        onClick={openEditForm}
                        disabled={saving || deleting}
                      >
                        <Pencil size={13} aria-hidden="true" />
                        <span>Edit Interview</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="cem-btn cem-btn-primary cem-compact-btn"
                        onClick={openScheduleInterviewForm}
                        disabled={saving || deleting}
                      >
                        <Calendar size={13} aria-hidden="true" />
                        <span>Schedule Interview</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {((!isInterview && jobLink) || detailTextSections.length > 0) && (
                <div className="cem-detail-additional">
                  {!isInterview && jobLink && (
                    <div className="cem-detail-section">
                      <span className="cem-detail-label">Job Link</span>
                      {jobUrlIsValid ? (
                        <a
                          href={jobLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cem-detail-link"
                        >
                          <ExternalLink size={14} aria-hidden="true" />
                          <span>Open Job Posting</span>
                        </a>
                      ) : (
                        <span className="cem-detail-value">{jobLink}</span>
                      )}
                    </div>
                  )}

                  {detailTextSections.map(section => (
                    <div key={section.label} className="cem-detail-section">
                      <span className="cem-detail-label">{section.label}</span>
                      <p className="cem-detail-notes">{section.value}</p>
                    </div>
                  ))}
                </div>
              )}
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
                  className={`cem-select status-${currentJobStatus.toLowerCase().replace(/\s+/g, '-')}`}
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

          <div
            className={`cem-scroll-indicator${canScrollDown ? ' visible' : ''}`}
            aria-hidden={!canScrollDown}
          >
            <button
              type="button"
              className="cem-scroll-pill"
              onClick={handleScrollDown}
              tabIndex={canScrollDown ? 0 : -1}
              aria-label="Scroll down to more details"
            >
              <ChevronDown size={13} aria-hidden="true" />
              <span>More details below</span>
            </button>
          </div>
        </div>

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
