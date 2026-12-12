// ============================================================
// EditJob.jsx - Edit an existing job application
// ============================================================
import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/Layout'
import API_URL from '../api'
import { ArrowLeft, CheckCircle2, AlertTriangle, CalendarPlus } from 'lucide-react'
import JobFormSections, { UnsavedChangesModal } from '../components/JobFormSections'
import ApplicationProgressTracker from '../components/ApplicationProgressTracker'
import JobInterviewsSection from '../components/JobInterviewsSection'
import {
  parseJobToForm,
  validateJobForm,
  serializeJobPayload,
} from '../utils/jobFormUtils'

export default function EditJob() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { getAuthHeaders } = useAuth()

  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [openInterviewSignal, setOpenInterviewSignal] = useState(0)
  const [interviewCount, setInterviewCount] = useState(0)
  const [showInterviewStageCard, setShowInterviewStageCard] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [showLeaveModal, setShowLeaveModal] = useState(false)

  useEffect(() => {
    setShowInterviewStageCard(false)
  }, [id])

  useEffect(() => {
    if (interviewCount > 0) {
      setShowInterviewStageCard(false)
    }
  }, [interviewCount])

  useEffect(() => {
    async function fetchJob() {
      try {
        const res = await fetch(`${API_URL}/api/jobs/${id}`, { headers: getAuthHeaders() })
        const data = await res.json()
        if (data.success) {
          setForm(parseJobToForm(data.data))
          setIsDirty(false)
        } else {
          setApiError(data.message || 'Job not found.')
        }
      } catch {
        setApiError('Cannot connect to server.')
      } finally {
        setLoading(false)
      }
    }
    fetchJob()
  }, [id])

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
    navigate('/jobs')
  }

  function handleStatusSelect(newStatus) {
    if (!form || saving || success || newStatus === form.status) return
    setForm(prev => ({ ...prev, status: newStatus }))
    setIsDirty(true)
    if (errors.status) setErrors(prev => ({ ...prev, status: '' }))
    setApiError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (saving || success) return

    const validationErrors = validateJobForm(form)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setSaving(true)
    setApiError('')
    setSuccess('')

    try {
      const payload = serializeJobPayload(form)
      const res = await fetch(`${API_URL}/api/jobs/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.success) {
        setIsDirty(false)
        setSuccess('Application updated successfully!')
        setTimeout(() => navigate('/jobs'), 1200)
      } else {
        setApiError(data.message || 'Update failed.')
      }
    } catch {
      setApiError('Cannot connect to server.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner text="Loading job details..." />

  if (!form) {
    return (
      <div className="form-page">
        <div className="alert alert-danger" role="alert">
          <AlertTriangle size={18} />
          <span>{apiError || 'Job not found.'}</span>
        </div>
        <Link to="/jobs" className="btn btn-secondary">
          <ArrowLeft size={16} />
          <span>Back to Jobs</span>
        </Link>
      </div>
    )
  }

  const hasScheduledInterview = interviewCount > 0
  const showScheduleInterview =
    Boolean(form) && form.status === 'Interview' && !hasScheduledInterview

  const statusAction = showScheduleInterview ? (
    <div className="job-status-action-wrap">
      <button
        type="button"
        className="btn btn-primary btn-sm job-status-schedule-btn"
        onClick={() => {
          setShowInterviewStageCard(true)
          setOpenInterviewSignal(s => s + 1)
          setTimeout(() => {
            document.getElementById('job-interviews-section')?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            })
          }, 50)
        }}
        disabled={saving || Boolean(success)}
      >
        <CalendarPlus size={15} aria-hidden="true" />
        <span>Schedule Interview</span>
      </button>
    </div>
  ) : form.status === 'Interview' && hasScheduledInterview ? (
    <div className="job-status-interview-summary">
      <div className="job-status-interview-summary__info">
        <span className="job-status-interview-summary__badge">
          Interview Scheduled
        </span>
        <span className="job-status-interview-summary__meta">
          View or edit details in the Interview Rounds section above.
        </span>
      </div>
    </div>
  ) : null

  return (
    <div className="form-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Edit Application</h1>
          <p className="page-subtitle">
            {form.company_name} &ndash; {form.job_title}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleAttemptLeave}
        >
          <ArrowLeft size={16} />
          <span>Back to Jobs</span>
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

      <ApplicationProgressTracker
        status={form.status}
        onStatusChange={handleStatusSelect}
        updating={saving || Boolean(success)}
        showInterviewStageCard={showInterviewStageCard}
        onScheduleInterview={() => {
          setShowInterviewStageCard(true)
          setOpenInterviewSignal(s => s + 1)
          setTimeout(() => {
            document.getElementById('job-interviews-section')?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            })
          }, 50)
        }}
      />

      <JobInterviewsSection
        jobId={id}
        companyName={form.company_name}
        jobTitle={form.job_title}
        jobStatus={form.status}
        openAddSignal={openInterviewSignal}
        onInterviewsCountChange={setInterviewCount}
      />

      <JobFormSections
        form={form}
        errors={errors}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={handleAttemptLeave}
        saving={saving || Boolean(success)}
        submitLabel="Update Application"
        savingLabel="Updating..."
        isDirty={isDirty}
        statusAction={statusAction}
      />

      <UnsavedChangesModal
        isOpen={showLeaveModal}
        onConfirmLeave={() => navigate('/jobs')}
        onStay={() => setShowLeaveModal(false)}
      />
    </div>
  )
}
