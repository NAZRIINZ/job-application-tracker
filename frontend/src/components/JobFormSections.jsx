import React from 'react'
import {
  Briefcase,
  FileText,
  CalendarClock,
  AlertCircle,
  Save,
  AlertTriangle,
} from 'lucide-react'
import {
  STATUS_OPTIONS,
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../utils/jobFormUtils'

function FieldError({ message }) {
  if (!message) return null
  return (
    <p className="form-error" role="alert">
      <AlertCircle size={14} aria-hidden="true" />
      <span>{message}</span>
    </p>
  )
}

export function UnsavedChangesModal({ isOpen, onConfirmLeave, onStay }) {
  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onStay}>
      <div className="modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="unsaved-modal-title">
        <div className="modal-icon--warning">
          <AlertTriangle size={24} />
        </div>
        <h3 id="unsaved-modal-title" className="modal-title">Discard unsaved changes?</h3>
        <p className="modal-desc">
          You have unsaved changes on this form. If you leave now, your changes will be lost.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onStay}>
            Keep Editing
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirmLeave}>
            Discard Changes
          </button>
        </div>
      </div>
    </div>
  )
}

export default function JobFormSections({
  form,
  errors,
  onChange,
  onSubmit,
  onCancel,
  saving,
  submitLabel,
  savingLabel = 'Saving...',
  isDirty,
  statusAction = null,
}) {
  return (
    <form className="job-form-sections" onSubmit={onSubmit} noValidate>
      {/* Section 1 – Job Information */}
      <section className="form-section-card" aria-labelledby="section-job-info">
        <div className="form-section-header">
          <span className="form-section-icon">
            <Briefcase size={18} />
          </span>
          <div>
            <h2 id="section-job-info" className="form-section-title">Job Information</h2>
            <p className="form-section-subtitle">Core role, company, and workplace details</p>
          </div>
        </div>

        <div className="form-section-body">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="job_title">
                Job Title <span className="required">*</span>
              </label>
              <input
                id="job_title"
                type="text"
                name="job_title"
                value={form.job_title}
                onChange={onChange}
                className={`form-control ${errors.job_title ? 'error' : ''}`}
                placeholder="e.g. Senior Frontend Engineer"
                required
              />
              <FieldError message={errors.job_title} />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="company_name">
                Company Name <span className="required">*</span>
              </label>
              <input
                id="company_name"
                type="text"
                name="company_name"
                value={form.company_name}
                onChange={onChange}
                className={`form-control ${errors.company_name ? 'error' : ''}`}
                placeholder="e.g. Stripe, Vercel, Google"
                required
              />
              <FieldError message={errors.company_name} />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="job_type">
                Job Type
              </label>
              <select
                id="job_type"
                name="job_type"
                value={form.job_type}
                onChange={onChange}
                className="form-control"
              >
                <option value="">Select job type</option>
                {JOB_TYPE_OPTIONS.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="work_mode">
                Work Mode
              </label>
              <select
                id="work_mode"
                name="work_mode"
                value={form.work_mode}
                onChange={onChange}
                className="form-control"
              >
                <option value="">Select work mode</option>
                {WORK_MODE_OPTIONS.map(mode => (
                  <option key={mode} value={mode}>{mode}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="location">
                Location
              </label>
              <input
                id="location"
                type="text"
                name="location"
                value={form.location}
                onChange={onChange}
                className="form-control"
                placeholder="e.g. San Francisco, CA or Remote"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="salary">
                Salary Range
              </label>
              <input
                id="salary"
                type="text"
                name="salary"
                value={form.salary}
                onChange={onChange}
                className="form-control"
                placeholder="e.g. $110,000 - $135,000"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2 – Application Details */}
      <section className="form-section-card" aria-labelledby="section-app-details">
        <div className="form-section-header">
          <span className="form-section-icon form-section-icon--violet">
            <FileText size={18} />
          </span>
          <div>
            <h2 id="section-app-details" className="form-section-title">Application Details</h2>
            <p className="form-section-subtitle">Submission timeline, current stage, and job posting link</p>
          </div>
        </div>

        <div className="form-section-body">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="application_date">
                Application Date <span className="required">*</span>
              </label>
              <input
                id="application_date"
                type="date"
                name="application_date"
                value={form.application_date}
                onChange={onChange}
                className={`form-control ${errors.application_date ? 'error' : ''}`}
                required
              />
              <FieldError message={errors.application_date} />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="status">
                Application Status <span className="required">*</span>
              </label>
              <select
                id="status"
                name="status"
                value={form.status}
                onChange={onChange}
                className={`form-control ${errors.status ? 'error' : ''}`}
              >
                {STATUS_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <FieldError message={errors.status} />
              {statusAction}
            </div>

            <div className="form-group form-grid-full">
              <label className="form-label" htmlFor="job_link">
                Job Posting URL
              </label>
              <input
                id="job_link"
                type="url"
                name="job_link"
                value={form.job_link}
                onChange={onChange}
                className={`form-control ${errors.job_link ? 'error' : ''}`}
                placeholder="https://company.com/careers/role-id"
              />
              <FieldError message={errors.job_link} />
            </div>

            <div className="form-group form-grid-full">
              <label className="form-label" htmlFor="job_description">
                Job Description
              </label>
              <textarea
                id="job_description"
                name="job_description"
                value={form.job_description}
                onChange={onChange}
                className="form-control"
                rows={4}
                placeholder="Paste key responsibilities, required skills, or role summary..."
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 3 – Follow-up Information */}
      <section className="form-section-card" aria-labelledby="section-followup-info">
        <div className="form-section-header">
          <span className="form-section-icon form-section-icon--slate">
            <CalendarClock size={18} />
          </span>
          <div>
            <h2 id="section-followup-info" className="form-section-title">Follow-up Information</h2>
            <p className="form-section-subtitle">Reminders, personal notes, and extra context</p>
          </div>
        </div>

        <div className="form-section-body">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="follow_up_date">
                Follow-up Date
              </label>
              <input
                id="follow_up_date"
                type="date"
                name="follow_up_date"
                value={form.follow_up_date}
                onChange={onChange}
                className="form-control"
              />
              <p className="form-hint">Set a reminder date to follow up with the recruiter or hiring team.</p>
            </div>

            <div className="form-group form-grid-full">
              <label className="form-label" htmlFor="notes">
                Notes
              </label>
              <textarea
                id="notes"
                name="notes"
                value={form.notes}
                onChange={onChange}
                className="form-control"
                rows={4}
                placeholder="Add referrals, resume version used, recruiter contact, or interview prep notes..."
              />
            </div>

            <div className="form-group form-grid-full">
              <label className="form-label" htmlFor="additional_details">
                Additional Details
              </label>
              <textarea
                id="additional_details"
                name="additional_details"
                value={form.additional_details}
                onChange={onChange}
                className="form-control"
                rows={3}
                placeholder="Any extra information such as benefits, relocation support, or portfolio links..."
              />
            </div>
          </div>
        </div>
      </section>

      {/* Form Action Bar */}
      <div className="form-actions-bar">
        <span className="form-actions-hint">
          {isDirty ? 'You have unsaved changes.' : 'Fields marked with * are required.'}
        </span>

        <div className="form-actions-buttons">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
          >
            <Save size={16} />
            <span>{saving ? savingLabel : submitLabel}</span>
          </button>
        </div>
      </div>
    </form>
  )
}
