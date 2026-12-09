// ============================================================
// AddJob.jsx - Form to add a new job application
// ============================================================
import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import API_URL from '../api'
import { ArrowLeft, CheckCircle2, AlertTriangle, CalendarPlus, Calendar, Clock, Pencil, X } from 'lucide-react'
import JobFormSections, { UnsavedChangesModal } from '../components/JobFormSections'
import InterviewFormSections from '../components/InterviewFormSections'
import {
  createInitialJobForm,
  validateJobForm,
  serializeJobPayload,
} from '../utils/jobFormUtils'
import {
  createInitialInterviewForm,
  validateInterviewForm,
  serializeInterviewPayload,
  formatInterviewDate,
  formatInterviewTime,
  toInputDate,
} from '../utils/interviewFormUtils'

function normalizeKeyPart(val) {
  return String(val || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

export default function AddJob() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { getAuthHeaders } = useAuth()

  const dateParam = searchParams.get('date')
  const initialAppDate =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : undefined
  const fromCalendar = searchParams.get('from') === 'calendar'
  const returnPath = fromCalendar
    ? (initialAppDate ? `/calendar?date=${encodeURIComponent(initialAppDate)}` : '/calendar')
    : '/jobs'

  const [form, setForm] = useState(() =>
    createInitialJobForm(initialAppDate ? { application_date: initialAppDate } : {})
  )
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [showLeaveModal, setShowLeaveModal] = useState(false)
  const [existingInterviews, setExistingInterviews] = useState([])
  const [pendingInterview, setPendingInterview] = useState(null)
  const [showInterviewModal, setShowInterviewModal] = useState(false)

  useEffect(() => {
    let active = true
    async function loadInterviews() {
      try {
        const res = await fetch(`${API_URL}/api/interviews`, { headers: getAuthHeaders() })
        const data = await res.json()
        if (active && res.ok && data.success) {
          setExistingInterviews(Array.isArray(data.data) ? data.data : [])
        }
      } catch {
        // Non-blocking
      }
    }
    loadInterviews()
    return () => { active = false }
  }, [getAuthHeaders])

  useEffect(() => {
    if (!isDirty || success) return undefined
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty, success])

  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    setIsDirty(true)
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }))
    setApiError('')
  }

  function handleAttemptLeave() {
    if (isDirty && !success) {
      setShowLeaveModal(true)
      return
    }
    navigate(returnPath)
  }

  const hasScheduledInterview = Boolean(pendingInterview)
  const showScheduleInterview =
    form.status === 'Interview' && !hasScheduledInterview

  const statusAction =
    form.status === 'Interview' ? (
      showScheduleInterview ? (
        <div className="job-status-action-wrap">
          <button
            type="button"
            className="btn btn-primary btn-sm job-status-schedule-btn"
            onClick={() => setShowInterviewModal(true)}
            disabled={loading || Boolean(success)}
          >
            <CalendarPlus size={15} aria-hidden="true" />
            <span>Schedule Interview</span>
          </button>
        </div>
      ) : (
        <div className="job-status-interview-summary">
          <div className="job-status-interview-summary__info">
            <span className="job-status-interview-summary__badge">
              Interview Scheduled · {pendingInterview.interview_type || 'Interview'}
            </span>
            <span className="job-status-interview-summary__meta">
              <Calendar size={13} aria-hidden="true" />
              {formatInterviewDate(pendingInterview.interview_date)}
              {pendingInterview.start_time && (
                <>
                  {' '}
                  <Clock size={13} aria-hidden="true" />
                  {formatInterviewTime(pendingInterview.start_time)}
                </>
              )}
            </span>
          </div>
          <div className="job-status-interview-summary__actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowInterviewModal(true)}
              disabled={loading || Boolean(success)}
            >
              <Pencil size={13} aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPendingInterview(null)}
              disabled={loading || Boolean(success)}
              aria-label="Remove scheduled interview"
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      )
    ) : null

  async function handleSubmit(e) {
    e.preventDefault()
    if (loading || success) return

    const validationErrors = validateJobForm(form)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setLoading(true)
    setApiError('')
    setSuccess('')

    try {
      const payload = serializeJobPayload(form)
      const res = await fetch(`${API_URL}/api/jobs`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await res.json()

      if (data.success) {
        const createdJobId = data.data?.id

        if (form.status === 'Interview' && pendingInterview && createdJobId) {
          const interviewPayload = serializeInterviewPayload({
            ...pendingInterview,
            job_id: String(createdJobId),
          })
          const ivRes = await fetch(`${API_URL}/api/interviews`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(interviewPayload),
          })
          const ivData = await ivRes.json()
          if (!ivRes.ok || !ivData.success) {
            setIsDirty(false)
            setApiError(
              ivData.message ||
                'Application saved, but scheduling the interview failed. You can add it from the application details.'
            )
            return
          }
        }

        const nextRedirect = fromCalendar
          ? `/calendar?date=${encodeURIComponent(form.application_date || initialAppDate || '')}`
          : '/jobs'
        setIsDirty(false)
        setSuccess(
          form.status === 'Interview' && pendingInterview
            ? 'Application and interview saved successfully!'
            : 'Application added successfully!'
        )
        setTimeout(() => navigate(nextRedirect), 1000)
      } else {
        const debugInfo = data.debug
          ? ` [${data.debug.code}: ${data.debug.sqlMsg || data.debug.detail}]`
          : ''
        setApiError((data.message || 'Failed to add job.') + debugInfo)
      }
    } catch {
      setApiError('Cannot connect to server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="form-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Add Application</h1>
          <p className="page-subtitle">
            Track a new job you&apos;ve applied to or saved for later
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleAttemptLeave}
        >
          <ArrowLeft size={16} />
          <span>{fromCalendar ? 'Back to Calendar' : 'Back to Jobs'}</span>
        </button>
      </div>

      {success && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}

      {apiError && (
        <div className="alert alert-danger" role="alert">
          <AlertTriangle size={18} />
          <span>{apiError}</span>
        </div>
      )}

      <JobFormSections
        form={form}
        errors={errors}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={handleAttemptLeave}
        saving={loading || Boolean(success)}
        submitLabel="Save Application"
        savingLabel="Saving..."
        isDirty={isDirty}
        statusAction={statusAction}
      />

      {showInterviewModal && (
        <DraftInterviewModal
          jobForm={form}
          initialInterview={pendingInterview}
          existingInterviews={existingInterviews}
          onClose={() => setShowInterviewModal(false)}
          onSave={draft => {
            setPendingInterview(draft)
            setIsDirty(true)
            setShowInterviewModal(false)
          }}
        />
      )}

      <UnsavedChangesModal
        isOpen={showLeaveModal}
        onConfirmLeave={() => navigate(returnPath)}
        onStay={() => setShowLeaveModal(false)}
      />
    </div>
  )
}

function DraftInterviewModal({
  jobForm,
  initialInterview,
  existingInterviews = [],
  onClose,
  onSave,
}) {
  const [ivForm, setIvForm] = useState(() =>
    initialInterview
      ? { ...initialInterview }
      : createInitialInterviewForm({
          job_id: 'draft',
          interview_date: jobForm.application_date || '',
        })
  )
  const [ivErrors, setIvErrors] = useState({})
  const [duplicateError, setDuplicateError] = useState('')

  function handleChange(e) {
    const { name, value } = e.target
    setIvForm(prev => ({ ...prev, [name]: value }))
    setIvErrors(prev => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
    setDuplicateError('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    const errs = validateInterviewForm(ivForm, [], null)

    const targetCompany = normalizeKeyPart(jobForm.company_name)
    const targetRole = normalizeKeyPart(jobForm.job_title)
    if (targetCompany && targetRole && ivForm.interview_date) {
      const duplicate = existingInterviews.find(item => {
        const sameCompany = normalizeKeyPart(item.company_name) === targetCompany
        const sameRole = normalizeKeyPart(item.job_title) === targetRole
        const sameDate = toInputDate(item.interview_date) === ivForm.interview_date
        const itemTime = item.interview_time ? String(item.interview_time).slice(0, 5) : ''
        const formTime = ivForm.start_time || ''
        const sameType =
          (item.interview_type || 'Phone Screen') ===
          (ivForm.interview_type || 'Phone Screen')
        return sameCompany && sameRole && sameDate && itemTime === formTime && sameType
      })
      if (duplicate) {
        errs.duplicate =
          'A matching interview round already exists for this company, role, date, and time.'
      }
    }

    setIvErrors(errs)
    if (errs.duplicate) {
      setDuplicateError(errs.duplicate)
      return
    }
    if (Object.keys(errs).length > 0) return

    onSave(ivForm)
  }

  return (
    <div className="modal-overlay job-detail-overlay" onClick={onClose}>
      <div
        className="modal job-detail-modal interview-schedule-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="draft-interview-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="job-detail-modal__header">
          <div className="job-detail-modal__heading">
            <h3 id="draft-interview-modal-title" className="job-detail-modal__company">
              Schedule Interview
            </h3>
            <p className="job-detail-modal__title">
              {(jobForm.company_name || 'New Application')} — {(jobForm.job_title || 'Job Role')}
            </p>
          </div>
          <button
            type="button"
            className="job-detail-modal__close"
            aria-label="Close interview scheduler"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="job-detail-modal__body">
          {duplicateError && (
            <div className="alert alert-danger mb-16" role="alert">
              <AlertTriangle size={16} />
              <span>{duplicateError}</span>
            </div>
          )}

          <InterviewFormSections
            form={ivForm}
            errors={ivErrors}
            onChange={handleChange}
            onSubmit={handleSubmit}
            onCancel={onClose}
            saving={false}
            submitLabel={initialInterview ? 'Update Interview' : 'Save Interview'}
            savingLabel="Saving..."
            lockJob
            lockedCompany={jobForm.company_name || 'New Application'}
            lockedPosition={jobForm.job_title || 'Job Role'}
          />
        </div>
      </div>
    </div>
  )
}
