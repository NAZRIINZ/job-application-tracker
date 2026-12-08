import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import API_URL from '../api'
import { StatusBadge, LoadingSpinner, ConfirmModal } from '../components/Layout'
import { parseJobToForm } from '../utils/jobFormUtils'
import { Search, X, AlertTriangle, ClipboardList, ExternalLink, Pencil, Trash2, MapPin, Banknote, Calendar, Eye } from 'lucide-react'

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

  // View details modal (used by mobile cards)
  const [detailJob, setDetailJob] = useState(null)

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

  // Re-fetch whenever filters or page changes
  useEffect(() => {
    fetchJobs()
  }, [fetchJobs])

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
    <div className="page-container">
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
                    <tr key={job.id}>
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
                      <td>
                        <StatusBadge status={job.status} />
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn btn-icon"
                            title="View Details"
                            aria-label={`View details for ${job.company_name}`}
                            onClick={() => setDetailJob(job)}
                          >
                            <Eye size={15} aria-hidden="true" />
                          </button>
                          <button
                            className="btn btn-icon"
                            title="Edit"
                            onClick={() => navigate(`/jobs/${job.id}/edit`)}
                          >
                            ✏️
                          </button>
                          <button
                            className="btn btn-icon"
                            title="Delete"
                            onClick={() => openDeleteModal(job)}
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
              <article key={job.id} className="job-mobile-card">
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

                <div className="job-mobile-card__footer">
                  <StatusBadge status={job.status} />

                  <div className="job-mobile-card__actions">
                    <button
                      type="button"
                      className="job-mobile-action-btn"
                      title="View Details"
                      aria-label={`View details for ${job.company_name}`}
                      onClick={() => setDetailJob(job)}
                    >
                      <Eye size={14} aria-hidden="true" />
                      <span>Details</span>
                    </button>
                    <button
                      type="button"
                      className="job-mobile-icon-btn"
                      title="Edit"
                      aria-label={`Edit ${job.company_name}`}
                      onClick={() => navigate(`/jobs/${job.id}/edit`)}
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="job-mobile-icon-btn job-mobile-icon-btn--danger"
                      title="Delete"
                      aria-label={`Delete ${job.company_name}`}
                      onClick={() => openDeleteModal(job)}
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
        onClose={() => setDetailJob(null)}
        onEdit={(id) => {
          setDetailJob(null)
          navigate(`/jobs/${id}/edit`)
        }}
      />
    </div>
  )
}

function hasValue(val) {
  return val !== null && val !== undefined && String(val).trim() !== ''
}

function JobDetailModal({ job, onClose, onEdit }) {
  if (!job) return null

  const parsed = parseJobToForm(job)
  const companyName = hasValue(parsed.company_name) ? parsed.company_name.trim() : ''
  const jobTitle = hasValue(parsed.job_title) ? parsed.job_title.trim() : ''
  const status = hasValue(parsed.status) ? parsed.status.trim() : ''

  const infoItems = [
    {
      label: 'Applied Date',
      value: hasValue(job.application_date) ? formatDate(job.application_date) : '',
    },
    {
      label: 'Follow-up Date',
      value: hasValue(job.follow_up_date) ? formatDate(job.follow_up_date) : '',
      overdue: hasValue(job.follow_up_date) && isOverdue(job.follow_up_date),
    },
    { label: 'Location', value: hasValue(parsed.location) ? parsed.location.trim() : '' },
    { label: 'Salary', value: hasValue(parsed.salary) ? parsed.salary.trim() : '' },
    { label: 'Job Type', value: hasValue(parsed.job_type) ? parsed.job_type.trim() : '' },
    { label: 'Work Mode', value: hasValue(parsed.work_mode) ? parsed.work_mode.trim() : '' },
  ].filter(item => hasValue(item.value))

  const jobLink = hasValue(parsed.job_link) ? parsed.job_link.trim() : ''
  const textSections = [
    { label: 'Job Description', value: hasValue(parsed.job_description) ? parsed.job_description.trim() : '' },
    { label: 'Notes', value: hasValue(parsed.notes) ? parsed.notes.trim() : '' },
    { label: 'Additional Details', value: hasValue(parsed.additional_details) ? parsed.additional_details.trim() : '' },
  ].filter(section => hasValue(section.value))

  return (
    <div className="modal-overlay job-detail-overlay" onClick={onClose}>
      <div
        className="modal job-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-detail-company"
        onClick={e => e.stopPropagation()}
      >
        <div className="job-detail-modal__header">
          <div className="job-detail-modal__heading">
            {companyName && (
              <h3 id="job-detail-company" className="job-detail-modal__company">
                {companyName}
              </h3>
            )}
            {jobTitle && <p className="job-detail-modal__title">{jobTitle}</p>}
            {status && (
              <div className="job-detail-modal__status">
                <StatusBadge status={status} />
              </div>
            )}
          </div>
          <button
            type="button"
            className="job-detail-modal__close"
            aria-label="Close details"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="job-detail-modal__body">
          {infoItems.length > 0 && (
            <div className="job-detail-modal__grid">
              {infoItems.map(item => (
                <div key={item.label} className="job-detail-modal__item">
                  <span className="job-detail-modal__label">{item.label}</span>
                  <span
                    className="job-detail-modal__value"
                    style={item.overdue ? { color: '#ef4444' } : undefined}
                  >
                    {item.value}
                    {item.overdue && ' ⚠'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {(jobLink || textSections.length > 0) && (
            <div className="job-detail-modal__additional">
              {jobLink && (
                <div className="job-detail-modal__section">
                  <span className="job-detail-modal__label">Job Link</span>
                  <a
                    href={jobLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="job-detail-modal__link"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    <span>Open Job Posting</span>
                  </a>
                </div>
              )}

              {textSections.map(section => (
                <div key={section.label} className="job-detail-modal__section">
                  <span className="job-detail-modal__label">{section.label}</span>
                  <p className="job-detail-modal__notes">{section.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modal-actions job-detail-modal__actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onEdit(job.id)}
          >
            <Pencil size={14} aria-hidden="true" />
            <span>Edit Application</span>
          </button>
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
