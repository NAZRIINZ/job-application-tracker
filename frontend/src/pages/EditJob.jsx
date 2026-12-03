// ============================================================
// EditJob.jsx - Edit an existing job application
// ============================================================
import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/Layout'
import API_URL from '../api'
import { ArrowLeft, CheckCircle2, AlertTriangle } from 'lucide-react'
import JobFormSections, { UnsavedChangesModal } from '../components/JobFormSections'
import ApplicationProgressTracker from '../components/ApplicationProgressTracker'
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
  const [statusUpdating, setStatusUpdating] = useState(false)
  const [statusError, setStatusError] = useState('')
  const [statusFeedback, setStatusFeedback] = useState('')
  const [isDirty, setIsDirty] = useState(false)
  const [showLeaveModal, setShowLeaveModal] = useState(false)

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

  async function handleDirectStatusChange(newStatus) {
    if (!form || statusUpdating || newStatus === form.status) return

    setStatusUpdating(true)
    setStatusError('')
    setStatusFeedback('')

    try {
      const res = await fetch(`${API_URL}/api/jobs/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus }),
      })
      const data = await res.json()

      if (res.ok && data.success) {
        setForm(prev => ({ ...prev, status: newStatus }))
        if (errors.status) setErrors(prev => ({ ...prev, status: '' }))
        const displayLabel = newStatus === 'Wishlist' ? 'Saved Jobs' : newStatus
        setStatusFeedback(`Status updated to ${displayLabel}.`)
      } else {
        setStatusError(data.message || 'Failed to update status.')
      }
    } catch {
      setStatusError('Cannot connect to server.')
    } finally {
      setStatusUpdating(false)
    }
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
        onStatusChange={handleDirectStatusChange}
        updating={statusUpdating || saving}
        onScheduleInterview={() => navigate('/interviews')}
        error={statusError}
        feedback={statusFeedback}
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
      />

      <UnsavedChangesModal
        isOpen={showLeaveModal}
        onConfirmLeave={() => navigate('/jobs')}
        onStay={() => setShowLeaveModal(false)}
      />
    </div>
  )
}
