import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import API_URL from '../api'
import { StatusBadge, LoadingSpinner, ConfirmModal } from '../components/Layout'
import InterviewFormSections from '../components/InterviewFormSections'
import ScrollableModalBody from '../components/ModalScrollControls'
import { parseJobToForm } from '../utils/jobFormUtils'
import {
  createInitialInterviewForm,
  parseInterviewToForm,
  serializeInterviewPayload,
  validateInterviewForm,
  formatInterviewDate,
  formatInterviewTime,
  isHttpUrl,
} from '../utils/interviewFormUtils'
import {
  Search, X, AlertTriangle, ClipboardList, ExternalLink, Pencil, Trash2,
  MapPin, Banknote, Calendar, Eye, CalendarPlus, Clock, UserCheck, Link2,
  ChevronDown, CheckCircle2, Loader2,
} from 'lucide-react'

const STATUS_OPTIONS = [
    { value: 'Wishlist', label: 'Saved Jobs' },
    { value: 'Applied', label: 'Applied' },
    { value: 'Interview', label: 'Interview' },
    { value: 'Offer Received', label: 'Offer Received' },
    { value: 'Rejected', label: 'Rejected' }
]

function formatDate(dateStr) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function JobList() {
  const { getAuthHeaders } = useAuth()
  const navigate = useNavigate()

  // Data
  const [jobs, setJobs]           = useState([])
  const [pagination, setPagination] = useState({})
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState('')

  // Filters & pagination
  const [search,   setSearch]     = useState('')
  const [status, setStatus] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page,     setPage]       = useState(1)

  // Delete modal
  const [deleteModal, setDeleteModal] = useState({ open: false, jobId: null, name: '' })
  const [deleting,    setDeleting]    = useState(false)

  // View details modal, inline status editing & interviews
  const [detailJob, setDetailJob] = useState(null)
  const [interviews, setInterviews] = useState([])
  const [editingStatusJobId, setEditingStatusJobId] = useState(null)
  const [updatingStatusIds, setUpdatingStatusIds] = useState({})
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)
  const [interviewModal, setInterviewModal] = useState({
    open: false,
    job: null,
    editInterview: null,
  })

  const showToast = useCallback((type, message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ type, message })
    toastTimerRef.current = setTimeout(() => setToast(null), 4000)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  // useCallback memoizes the function so it doesn't re-create on every render
  const fetchJobs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      // Build URL with query parameters
      const params = new URLSearchParams({ page, limit: 10 })
      if (search) params.set('search', search)
      if (status) params.set('status', status)
      if (fromDate) params.set('fromDate', fromDate)
      if (toDate) params.set('toDate', toDate)

        
        const res = await fetch(`${API_URL}/api/jobs?${params}`, { headers: getAuthHeaders() })
      const data = await res.json()

      if (data.success) {
        setJobs(data.data)
        setPagination(data.pagination)
      } else {
        setError(data.message || 'Failed to load jobs.')
      }
    } catch {
      setError('Cannot connect to server.')
    } finally {
      setLoading(false)
    }
  }, [search, status, fromDate, toDate, page, getAuthHeaders])

  const fetchInterviews = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/interviews`, { headers: getAuthHeaders() })
      const data = await res.json()
      if (res.ok && data.success) {
        setInterviews(Array.isArray(data.data) ? data.data : [])
      }
    } catch {
      // Keep existing interviews if background refresh fails
    }
  }, [getAuthHeaders])

  // Re-fetch whenever filters or page changes
  useEffect(() => {
    fetchJobs()
  }, [fetchJobs])

  useEffect(() => {
    fetchInterviews()
  }, [fetchInterviews])

  // Handle search with small delay (debounce)
  const [searchInput, setSearchInput] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(1) // Reset to first page when searching
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  function handleStatusChange(e) {
    setStatus(e.target.value)
    setPage(1)
  }

  function openDeleteModal(job) {
    setDeleteModal({ open: true, jobId: job.id, name: job.company_name })
  }

  async function handleInlineStatusUpdate(job, newStatus) {
    if (!job || updatingStatusIds[job.id]) return
    if (job.status === newStatus) {
      setEditingStatusJobId(null)
      return
    }

    const jobKey = String(job.id)
    setUpdatingStatusIds(prev => ({ ...prev, [jobKey]: true }))

    try {
      const res = await fetch(`${API_URL}/api/jobs/${job.id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus }),
      })

      let data = {}
      try {
        data = await res.json()
      } catch {
        data = {}
      }

      if (res.status === 401) {
        showToast('error', 'Session expired. Please sign in again.')
        return
      }

      if (!res.ok || !data.success) {
        showToast('error', data.message || 'Failed to update application status.')
        return
      }

      const updatedJob = data.data
        ? { ...job, ...data.data }
        : { ...job, status: newStatus }

      setJobs(prev =>
        prev.map(j => (String(j.id) === jobKey ? updatedJob : j))
      )
      setDetailJob(prev =>
        prev && String(prev.id) === jobKey ? updatedJob : prev
      )
      setEditingStatusJobId(null)

      const displayLabel = newStatus === 'Wishlist' ? 'Saved Jobs' : newStatus
      showToast('success', `${job.company_name} updated to ${displayLabel}.`)
    } catch {
      showToast('error', 'Network error. Could not update status.')
    } finally {
      setUpdatingStatusIds(prev => {
        const next = { ...prev }
        delete next[jobKey]
        return next
      })
    }
  }

  function openScheduleInterview(job) {
    setInterviewModal({ open: true, job, editInterview: null })
  }

  function openEditInterview(job, interview) {
    setInterviewModal({ open: true, job, editInterview: interview })
  }

  function closeInterviewModal() {
    setInterviewModal({ open: false, job: null, editInterview: null })
  }

  async function handleDelete() {
    setDeleting(true)
    try {
        const res = await fetch(`${API_URL}/api/jobs/${deleteModal.jobId}`, {
        method:  'DELETE',
        headers: getAuthHeaders()
      })
      const data = await res.json()
      if (data.success) {
        setDeleteModal({ open: false, jobId: null, name: '' })
        fetchJobs() // Refresh the list
      } else {
        alert(data.message || 'Delete failed.')
      }
    } catch {
      alert('Server error.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="page-container jobs-page">
      {/* Page header */}
      <div className="page-header jobs-page-header">
        <div>
          <h1 className="page-title">My Applications</h1>
          <p className="page-subtitle">
            {pagination.totalJobs || 0} total application{pagination.totalJobs !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="jobs-header-actions">
          <Link to="/jobs/new" className="btn btn-primary jobs-add-btn">
            + Add Application
          </Link>
        </div>
      </div>

      {toast && (
        <div
          className={`alert ${toast.type === 'error' ? 'alert-danger' : 'alert-success'} mb-16 inline-status-toast`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={16} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={16} aria-hidden="true" />
          )}
          <span style={{ flex: 1 }}>{toast.message}</span>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Search and filters */}
      <div className="card mb-16 jobs-filters-card">
        <div className="card-body jobs-filters-body" style={{ padding: '16px 20px' }}>
          <div className="filters-bar">
            <div className="search-box">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                className="form-control"
                placeholder="Search by company, title, or location..."
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
              />
            </div>
            <div className="filter-select">
              <select
                className="form-control"
                value={status}
                onChange={handleStatusChange}
              >
                              <option value="">All Statuses</option>

                              {STATUS_OPTIONS.map(s => (
                                  <option key={s.value} value={s.value}>
                                      {s.label}
                                  </option>
                              ))}
              </select>
                      </div>
                      {/* From Date */}
                      <div className="filter-select">
                          <input
                              type="date"
                              className="form-control"
                              value={fromDate}
                              max={toDate || undefined}
                              title="From Date"
                              onChange={e => {
                                  setFromDate(e.target.value)
                                  setPage(1)
                              }}
                          />
                      </div>

                      {/* To Date */}
                      <div className="filter-select">
                          <input
                              type="date"
                              className="form-control"
                              value={toDate}
                              min={fromDate || undefined}
                              title="To Date"
                              onChange={e => {
                                  setToDate(e.target.value)
                                  setPage(1)
                              }}
                          />
                      </div>
                      {(search || status || fromDate || toDate) && (
              <button
                className="btn btn-secondary"
                              onClick={() => {
                                  setSearchInput('')
                                  setSearch('')
                                  setStatus('')
                                  setFromDate('')
                                  setToDate('')
                                  setPage(1)
                              }}
              >
                ✕ Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="alert alert-danger">
          <span><AlertTriangle size={15} style={{ verticalAlign: 'middle' }} /></span>
          <span>{error}</span>
        </div>
      )}

      {/* Loading state */}
      {loading ? (
        <LoadingSpinner text="Loading applications..." />
      ) : jobs.length === 0 ? (
        /* Empty state */
        <div className="card jobs-empty-card">
          <div className="empty-state">
               <div className="empty-icon">{search || status || fromDate || toDate ? '🔍' : '📋'}</div>
            <p className="empty-title">
                 {search || status || fromDate || toDate? 'No matching applications': 'No applications yet'}
            </p>
            <p className="empty-desc">
                  {search || status || fromDate || toDate
                ? 'Try adjusting your search or filters'
                : 'Start by adding your first job application'}
            </p>
                 {!search && !status && !fromDate && !toDate && (
              <Link to="/jobs/new" className="btn btn-primary">Add First Application</Link>
            )}
          </div>
        </div>
      ) : (
        /* Jobs table (desktop & tablet) + compact cards (mobile) */
        <>
          <div className="card jobs-desktop-table">
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Company / Role</th>
                    <th>Location</th>
                    <th>Salary</th>
                    <th>Applied Date</th>
                    <th>Follow-up</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map(job => (
                    <tr
                      key={job.id}
                      className="job-row-clickable"
                      tabIndex={0}
                      onClick={() => setDetailJob(job)}
                      onKeyDown={e => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setDetailJob(job)
                        }
                      }}
                    >
                      <td>
                        <div className="company-cell">
                          <span className="company-name">{job.company_name}</span>
                          <span className="job-title-small">{job.job_title}</span>
                        </div>
                      </td>
                      <td>
                        <span className="text-sm text-muted truncate">
                          {job.location || '—'}
                        </span>
                      </td>
                      <td>
                        <span className="text-sm">
                          {job.salary || '—'}
                        </span>
                      </td>
                      <td>
                        <span className="text-sm">{formatDate(job.application_date)}</span>
                      </td>
                      <td>
                        <span className={`text-sm ${isOverdue(job.follow_up_date) ? '' : ''}`}
                          style={{ color: isOverdue(job.follow_up_date) ? '#ef4444' : 'inherit' }}
                        >
                          {job.follow_up_date ? formatDate(job.follow_up_date) : '—'}
                          {isOverdue(job.follow_up_date) && ' ⚠'}
                        </span>
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <InlineStatusCell
                          job={job}
                          isEditing={editingStatusJobId === job.id}
                          isUpdating={Boolean(updatingStatusIds[String(job.id)])}
                          onStartEdit={() => setEditingStatusJobId(job.id)}
                          onCancelEdit={() => setEditingStatusJobId(null)}
                          onSelectStatus={nextStatus =>
                            handleInlineStatusUpdate(job, nextStatus)
                          }
                        />
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn btn-icon"
                            title="Edit"
                            aria-label={`Edit ${job.company_name}`}
                            onClick={e => {
                              e.stopPropagation()
                              navigate(`/jobs/${job.id}/edit`)
                            }}
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon"
                            title="Delete"
                            aria-label={`Delete ${job.company_name}`}
                            onClick={e => {
                              e.stopPropagation()
                              openDeleteModal(job)
                            }}
                            style={{ color: '#ef4444' }}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile compact cards */}
          <div className="jobs-mobile-list">
            {jobs.map(job => (
              <article
                key={job.id}
                className="job-mobile-card job-mobile-card--clickable"
                onClick={() => setDetailJob(job)}
              >
                <div className="job-mobile-card__top">
                  <div className="job-mobile-card__identity">
                    <h3 className="job-mobile-card__company">{job.company_name}</h3>
                    <p className="job-mobile-card__title">{job.job_title}</p>
                  </div>
                  <span className="job-mobile-card__date">
                    <Calendar size={12} aria-hidden="true" />
                    <span>{formatDate(job.application_date)}</span>
                  </span>
                </div>

                <div className="job-mobile-card__meta">
                  <span className="job-mobile-card__meta-item">
                    <MapPin size={13} aria-hidden="true" />
                    <span>{job.location || '—'}</span>
                  </span>
                  <span className="job-mobile-card__meta-item">
                    <Banknote size={13} aria-hidden="true" />
                    <span>{job.salary || '—'}</span>
                  </span>
                </div>

                <div className="job-mobile-card__footer" onClick={e => e.stopPropagation()}>
                  <InlineStatusCell
                    job={job}
                    isEditing={editingStatusJobId === job.id}
                    isUpdating={Boolean(updatingStatusIds[String(job.id)])}
                    onStartEdit={() => setEditingStatusJobId(job.id)}
                    onCancelEdit={() => setEditingStatusJobId(null)}
                    onSelectStatus={nextStatus =>
                      handleInlineStatusUpdate(job, nextStatus)
                    }
                  />

                  <div className="job-mobile-card__actions">
                    <button
                      type="button"
                      className="job-mobile-icon-btn"
                      title="Edit"
                      aria-label={`Edit ${job.company_name}`}
                      onClick={e => {
                        e.stopPropagation()
                        navigate(`/jobs/${job.id}/edit`)
                      }}
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="job-mobile-icon-btn job-mobile-icon-btn--danger"
                      title="Delete"
                      aria-label={`Delete ${job.company_name}`}
                      onClick={e => {
                        e.stopPropagation()
                        openDeleteModal(job)
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="pagination jobs-pagination">
              <span className="pagination-info">
                Page {pagination.currentPage} of {pagination.totalPages}
              </span>
              <button
                className="page-btn"
                onClick={() => setPage(1)}
                disabled={page === 1}
              >«</button>
              <button
                className="page-btn"
                onClick={() => setPage(p => p - 1)}
                disabled={page === 1}
              >‹</button>

              {/* Page number buttons */}
              {generatePageNumbers(pagination.currentPage, pagination.totalPages).map((p, i) => (
                p === '...'
                  ? <span key={i} style={{ padding: '0 4px', color: '#6b7280' }}>...</span>
                  : <button
                      key={p}
                      className={`page-btn ${page === p ? 'active' : ''}`}
                      onClick={() => setPage(p)}
                    >{p}</button>
              ))}

              <button
                className="page-btn"
                onClick={() => setPage(p => p + 1)}
                disabled={page === pagination.totalPages}
              >›</button>
              <button
                className="page-btn"
                onClick={() => setPage(pagination.totalPages)}
                disabled={page === pagination.totalPages}
              >»</button>
            </div>
          )}
        </>
      )}

      {/* Delete confirmation modal */}
      <ConfirmModal
        isOpen={deleteModal.open}
        title="Delete Application"
        description={`Are you sure you want to delete the application for "${deleteModal.name}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteModal({ open: false, jobId: null, name: '' })}
        loading={deleting}
      />

      {/* Job details modal */}
      <JobDetailModal
        job={detailJob}
        interviews={interviews}
        onScheduleInterview={openScheduleInterview}
        onEditInterview={openEditInterview}
        onClose={() => setDetailJob(null)}
        onEdit={(id) => {
          setDetailJob(null)
          navigate(`/jobs/${id}/edit`)
        }}
      />

      {interviewModal.open && interviewModal.job && (
        <InterviewScheduleModal
          job={interviewModal.job}
          editInterview={interviewModal.editInterview}
          interviews={interviews}
          getAuthHeaders={getAuthHeaders}
          onClose={closeInterviewModal}
          onSaved={async () => {
            await fetchInterviews()
            closeInterviewModal()
          }}
        />
      )}
    </div>
  )
}

function InlineStatusCell({
  job,
  isEditing,
  isUpdating,
  onStartEdit,
  onCancelEdit,
  onSelectStatus,
}) {
  if (isEditing) {
    return (
      <div className="inline-status-edit">
        <select
          autoFocus
          aria-label={`Change status for ${job.company_name}`}
          className="form-control inline-status-select"
          value={job.status}
          disabled={isUpdating}
          onChange={e => onSelectStatus(e.target.value)}
          onBlur={() => {
            if (!isUpdating) onCancelEdit()
          }}
          onKeyDown={e => {
            if (e.key === 'Escape') onCancelEdit()
          }}
        >
          {STATUS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {isUpdating && (
          <Loader2 size={14} className="inline-status-spinner" aria-hidden="true" />
        )}
      </div>
    )
  }

  return (
    <button
      type="button"
      className="inline-status-trigger"
      onClick={onStartEdit}
      disabled={isUpdating}
      title="Click to change status"
      aria-label={`Status: ${job.status === 'Wishlist' ? 'Saved Jobs' : job.status}. Click to change.`}
    >
      <StatusBadge status={job.status} />
      {isUpdating ? (
        <Loader2 size={13} className="inline-status-spinner" aria-hidden="true" />
      ) : (
        <ChevronDown size={12} className="inline-status-chevron" aria-hidden="true" />
      )}
    </button>
  )
}

function hasValue(val) {
  return val !== null && val !== undefined && String(val).trim() !== ''
}

function JobDetailModal({
  job,
  interviews = [],
  onScheduleInterview,
  onEditInterview,
  onClose,
  onEdit,
}) {
  const [showInterviewDetails, setShowInterviewDetails] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    setShowInterviewDetails(false)
    setLogoFailed(false)
  }, [job?.id])

  if (!job) return null

  const parsed = parseJobToForm(job)
  const companyName = hasValue(parsed.company_name) ? parsed.company_name.trim() : ''
  const jobTitle = hasValue(parsed.job_title) ? parsed.job_title.trim() : ''
  const status = hasValue(parsed.status) ? parsed.status.trim() : ''

  const jobInterviews = interviews.filter(
    iv => String(iv.job_id) === String(job.id)
  )
  const scheduledInterview = jobInterviews[0] || null
  const showScheduleInterview =
    status === 'Interview' && jobInterviews.length === 0
  const parsedInterview = scheduledInterview
    ? parseInterviewToForm(scheduledInterview)
    : null

  const jobLink = hasValue(parsed.job_link) ? parsed.job_link.trim() : ''
  const leftItems = [
    { label: 'Company Name', value: companyName },
    { label: 'Company Location', value: hasValue(parsed.location) ? parsed.location.trim() : '' },
    { label: 'Job Post URL', value: jobLink, isLink: true },
    { label: 'Application Status', value: status, isStatus: true },
    {
      label: 'Applied Date',
      value: hasValue(job.application_date) ? formatDate(job.application_date) : '',
    },
    { label: 'Notes', value: hasValue(parsed.notes) ? parsed.notes.trim() : '', multiline: true },
  ].filter(item => hasValue(item.value))

  const rightItems = [
    { label: 'Job Position', value: jobTitle },
    { label: 'Salary', value: hasValue(parsed.salary) ? parsed.salary.trim() : '' },
    { label: 'Job Type', value: hasValue(parsed.job_type) ? parsed.job_type.trim() : '' },
    { label: 'Work Mode', value: hasValue(parsed.work_mode) ? parsed.work_mode.trim() : '' },
    {
      label: 'Follow-up Date',
      value: hasValue(job.follow_up_date) ? formatDate(job.follow_up_date) : '',
      overdue: hasValue(job.follow_up_date) && isOverdue(job.follow_up_date),
    },
  ].filter(item => hasValue(item.value))

  const textSections = [
    { label: 'Job Description', value: hasValue(parsed.job_description) ? parsed.job_description.trim() : '' },
    { label: 'Additional Details', value: hasValue(parsed.additional_details) ? parsed.additional_details.trim() : '' },
  ].filter(section => hasValue(section.value))

  const renderColumnItem = item => (
    <div key={item.label} className="job-info-item">
      <span className="job-detail-modal__label">{item.label}</span>
      {item.isStatus ? (
        <div className="job-info-item__badge">
          <StatusBadge status={item.value} />
        </div>
      ) : item.isLink ? (
        <a
          href={item.value}
          target="_blank"
          rel="noopener noreferrer"
          className="job-detail-modal__link"
        >
          <span>Open Job Posting</span>
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      ) : (
        <span
          className={`job-info-item__value ${item.multiline ? 'job-info-item__multiline' : ''}`}
          style={item.overdue ? { color: '#ef4444' } : undefined}
        >
          {item.value}
          {item.overdue && ' ⚠'}
        </span>
      )}
    </div>
  )

  return (
    <div className="modal-overlay job-detail-overlay" onClick={onClose}>
      <div
        className="modal job-detail-modal job-info-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-detail-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="job-info-header">
          <h3 id="job-detail-title" className="job-info-header__title">
            Job Information
          </h3>
          <button
            type="button"
            className="job-info-header__close"
            aria-label="Close details"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <ScrollableModalBody className="job-detail-modal__body job-info-body" resetKey={job.id}>
          <div className="job-info-body-actions">
            <button
              type="button"
              className="job-info-edit-btn"
              title="Edit Application"
              aria-label={`Edit ${companyName || 'application'}`}
              onClick={() => onEdit(job.id)}
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="job-info-columns">
            <div className="job-info-col">
              {leftItems.map(renderColumnItem)}
            </div>

            <div className="job-info-col">
              {hasValue(job.company_logo) && !logoFailed && (
                <div className="job-info-item">
                  <span className="job-detail-modal__label">Company Logo</span>
                  <div className="job-info-logo-wrap">
                    <img
                      src={job.company_logo}
                      alt={`${companyName || 'Company'} logo`}
                      className="job-info-logo"
                      onError={() => setLogoFailed(true)}
                    />
                  </div>
                </div>
              )}
              {rightItems.map(renderColumnItem)}
            </div>
          </div>

          {/* Interview Management Section */}
          {(showScheduleInterview || scheduledInterview) && (
            <div className="job-detail-interview-card job-info-interview-card">
              {showScheduleInterview && (
                <div className="job-detail-interview-prompt">
                  <div className="job-detail-interview-prompt__lead">
                    <span className="job-detail-interview-icon" aria-hidden="true">
                      <CalendarPlus size={16} />
                    </span>
                    <div>
                      <strong>Interview Stage Active</strong>
                      <p>Schedule your interview round to track dates, times, and notes.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm job-detail-interview-cta"
                    onClick={() => onScheduleInterview(job)}
                  >
                    <CalendarPlus size={14} aria-hidden="true" />
                    <span>Schedule Interview</span>
                  </button>
                </div>
              )}

              {scheduledInterview && parsedInterview && (
                <div className="job-detail-interview-scheduled">
                  <div className="job-detail-interview-top">
                    <div>
                      <span className="job-detail-interview-kicker">
                        Scheduled Interview · {scheduledInterview.interview_type || 'Interview'}
                      </span>
                      <div className="job-detail-interview-datetime">
                        <span>
                          <Calendar size={14} aria-hidden="true" />
                          {formatInterviewDate(scheduledInterview.interview_date)}
                        </span>
                        {scheduledInterview.interview_time && (
                          <span>
                            <Clock size={14} aria-hidden="true" />
                            {formatInterviewTime(scheduledInterview.interview_time)}
                            {parsedInterview.end_time ? ` – ${formatInterviewTime(parsedInterview.end_time)}` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="job-detail-interview-btns">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setShowInterviewDetails(v => !v)}
                      >
                        <Eye size={14} aria-hidden="true" />
                        <span>{showInterviewDetails ? 'Hide Interview' : 'View Interview'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onEditInterview(job, scheduledInterview)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        <span>Edit Interview</span>
                      </button>
                    </div>
                  </div>

                  {showInterviewDetails && (
                    <div className="job-detail-interview-meta">
                      {parsedInterview.interviewer_name && (
                        <div>
                          <span className="job-detail-modal__label">Interviewer</span>
                          <span className="job-detail-modal__value">
                            <UserCheck size={13} aria-hidden="true" /> {parsedInterview.interviewer_name}
                          </span>
                        </div>
                      )}
                      {parsedInterview.interview_location && (
                        <div>
                          <span className="job-detail-modal__label">Location / Meeting Link</span>
                          {isHttpUrl(parsedInterview.interview_location) ? (
                            <a
                              href={parsedInterview.interview_location}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="job-detail-modal__link"
                            >
                              <Link2 size={13} aria-hidden="true" />
                              <span>Join / Open Link</span>
                            </a>
                          ) : (
                            <span className="job-detail-modal__value">
                              {parsedInterview.interview_location}
                            </span>
                          )}
                        </div>
                      )}
                      {parsedInterview.notes && (
                        <div className="job-detail-interview-notes">
                          <span className="job-detail-modal__label">Notes</span>
                          <p className="job-detail-modal__notes">{parsedInterview.notes}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {textSections.length > 0 && (
            <div className="job-detail-modal__additional">
              {textSections.map(section => (
                <div key={section.label} className="job-detail-modal__section">
                  <span className="job-detail-modal__label">{section.label}</span>
                  <p className="job-detail-modal__notes">{section.value}</p>
                </div>
              ))}
            </div>
          )}
        </ScrollableModalBody>
      </div>
    </div>
  )
}

function InterviewScheduleModal({
  job,
  editInterview,
  interviews = [],
  getAuthHeaders,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(editInterview)
  const [form, setForm] = useState(() =>
    isEdit
      ? parseInterviewToForm(editInterview)
      : createInitialInterviewForm({ job_id: String(job.id) })
  )
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    setErrors(prev => {
      if (!prev[name] && !prev.duplicate) return prev
      const next = { ...prev }
      delete next[name]
      delete next.duplicate
      return next
    })
    setSubmitError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const editId = isEdit ? editInterview.id : null
    const errs = validateInterviewForm(form, interviews, editId)
    setErrors(errs)
    if (errs.duplicate) {
      setSubmitError(errs.duplicate)
      return
    }
    if (Object.keys(errs).length > 0) return

    setSaving(true)
    setSubmitError('')
    try {
      const payload = serializeInterviewPayload(form)
      const url = isEdit
        ? `${API_URL}/api/interviews/${editInterview.id}`
        : `${API_URL}/api/interviews`
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setSubmitError(data.message || 'Failed to save interview.')
        return
      }
      await onSaved()
    } catch {
      setSubmitError('Cannot connect to server.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay job-detail-overlay" onClick={onClose}>
      <div
        className="modal job-detail-modal interview-schedule-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-interview-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="job-detail-modal__header">
          <div className="job-detail-modal__heading">
            <h3 id="schedule-interview-modal-title" className="job-detail-modal__company">
              {isEdit ? 'Edit Interview' : 'Schedule Interview'}
            </h3>
            <p className="job-detail-modal__title">
              {job.company_name} — {job.job_title}
            </p>
          </div>
          <button
            type="button"
            className="job-detail-modal__close"
            aria-label="Close interview modal"
            onClick={onClose}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>

        <div className="job-detail-modal__body">
          {submitError && (
            <div className="alert alert-danger mb-16" role="alert">
              <AlertTriangle size={16} />
              <span>{submitError}</span>
            </div>
          )}

          <InterviewFormSections
            form={form}
            errors={errors}
            onChange={handleChange}
            onSubmit={handleSubmit}
            onCancel={onClose}
            saving={saving}
            submitLabel={isEdit ? 'Update Interview' : 'Schedule Interview'}
            savingLabel="Saving..."
            lockJob
            lockedCompany={job.company_name}
            lockedPosition={job.job_title}
          />
        </div>
      </div>
    </div>
  )
}

function isOverdue(dateStr) {
  if (!dateStr) return false
  return new Date(dateStr) < new Date() && new Date(dateStr).toDateString() !== new Date().toDateString()
}

function generatePageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = []
  if (current > 3) pages.push(1, '...')
  for (let i = Math.max(1, current - 2); i <= Math.min(total, current + 2); i++) pages.push(i)
  if (current < total - 2) pages.push('...', total)
  return pages
}
