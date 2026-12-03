// ============================================================
// AddJob.jsx - Form to add a new job application
// ============================================================
import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import API_URL from '../api'
import { ArrowLeft, CheckCircle2, AlertTriangle } from 'lucide-react'
import JobFormSections, { UnsavedChangesModal } from '../components/JobFormSections'
import {
  createInitialJobForm,
  validateJobForm,
  serializeJobPayload,
} from '../utils/jobFormUtils'

export default function AddJob() {
  const navigate = useNavigate()
  const { getAuthHeaders } = useAuth()

  const [form, setForm] = useState(createInitialJobForm)
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [showLeaveModal, setShowLeaveModal] = useState(false)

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
        setIsDirty(false)
        setSuccess('Application added successfully!')
        setTimeout(() => navigate('/jobs'), 1200)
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
      />

      <UnsavedChangesModal
        isOpen={showLeaveModal}
        onConfirmLeave={() => navigate('/jobs')}
        onStay={() => setShowLeaveModal(false)}
      />
    </div>
  )
}
