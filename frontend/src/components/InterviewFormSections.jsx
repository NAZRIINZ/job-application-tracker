import React from 'react';
import {
  Briefcase,
  CalendarClock,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Save,
} from 'lucide-react';
import { INTERVIEW_TYPES, INTERVIEW_RESULTS } from '../utils/interviewFormUtils';

function FieldError({ message }) {
  if (!message) return null;
  return (
    <p className="form-error" role="alert">
      <AlertCircle size={14} aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export default function InterviewFormSections({
  form,
  jobs = [],
  errors,
  onChange,
  onSubmit,
  onCancel,
  saving,
  submitLabel,
  savingLabel = 'Saving...',
  lockJob = false,
  lockedCompany = '',
  lockedPosition = '',
}) {
  const selectedJob = jobs.find(j => String(j.id) === String(form.job_id)) || null;
  const displayCompany = selectedJob ? selectedJob.company_name : lockedCompany;
  const displayPosition = selectedJob ? selectedJob.job_title : lockedPosition;

  return (
    <form className="job-form-sections" onSubmit={onSubmit} noValidate>
      {/* Section 1 – Application Information */}
      <section className="form-section-card" aria-labelledby="section-app-info">
        <div className="form-section-header">
          <span className="form-section-icon">
            <Briefcase size={18} />
          </span>
          <div>
            <h2 id="section-app-info" className="form-section-title">
              Application Information
            </h2>
            <p className="form-section-subtitle">
              {lockJob
                ? 'Automatically linked to this job application'
                : 'Link this interview round to an existing job application'}
            </p>
          </div>
        </div>

        <div className="form-section-body">
          <div className="form-grid">
            {!lockJob && (
              <div className="form-group form-grid-full">
                <label className="form-label" htmlFor="job_id">
                  Linked Job <span className="required">*</span>
                </label>
                <select
                  id="job_id"
                  name="job_id"
                  value={form.job_id}
                  onChange={onChange}
                  className={`form-control ${errors.job_id ? 'error' : ''}`}
                  required
                >
                  <option value="">Select a job application</option>
                  {jobs.map(job => (
                    <option key={job.id} value={job.id}>
                      {job.company_name} — {job.job_title}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.job_id} />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="linked_company">
                Company
              </label>
              <input
                id="linked_company"
                type="text"
                className="form-control"
                value={displayCompany}
                placeholder="Auto-filled from linked job"
                readOnly
                disabled
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="linked_position">
                Position
              </label>
              <input
                id="linked_position"
                type="text"
                className="form-control"
                value={displayPosition}
                placeholder="Auto-filled from linked job"
                readOnly
                disabled
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2 – Interview Schedule */}
      <section className="form-section-card" aria-labelledby="section-schedule">
        <div className="form-section-header">
          <span className="form-section-icon form-section-icon--violet">
            <CalendarClock size={18} />
          </span>
          <div>
            <h2 id="section-schedule" className="form-section-title">
              Interview Schedule
            </h2>
            <p className="form-section-subtitle">
              Set the date, time window, and interview round format
            </p>
          </div>
        </div>

        <div className="form-section-body">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="interview_date">
                Interview Date <span className="required">*</span>
              </label>
              <input
                id="interview_date"
                type="date"
                name="interview_date"
                value={form.interview_date}
                onChange={onChange}
                className={`form-control ${errors.interview_date ? 'error' : ''}`}
                required
              />
              <FieldError message={errors.interview_date} />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="interview_type">
                Interview Type
              </label>
              <select
                id="interview_type"
                name="interview_type"
                value={form.interview_type}
                onChange={onChange}
                className="form-control"
              >
                {INTERVIEW_TYPES.map(type => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="start_time">
                Start Time
              </label>
              <input
                id="start_time"
                type="time"
                name="start_time"
                value={form.start_time}
                onChange={onChange}
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="end_time">
                End Time
              </label>
              <input
                id="end_time"
                type="time"
                name="end_time"
                value={form.end_time}
                onChange={onChange}
                className={`form-control ${errors.end_time ? 'error' : ''}`}
              />
              <FieldError message={errors.end_time} />
            </div>
          </div>
        </div>
      </section>

      {/* Section 3 – Interview Details */}
      <section className="form-section-card" aria-labelledby="section-details">
        <div className="form-section-header">
          <span className="form-section-icon form-section-icon--slate">
            <UserCheck size={18} />
          </span>
          <div>
            <h2 id="section-details" className="form-section-title">
              Interview Details
            </h2>
            <p className="form-section-subtitle">
              Interviewer contact, meeting link or location, and preparation notes
            </p>
          </div>
        </div>

        <div className="form-section-body">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="interviewer_name">
                Interviewer Name
              </label>
              <input
                id="interviewer_name"
                type="text"
                name="interviewer_name"
                value={form.interviewer_name}
                onChange={onChange}
                className="form-control"
                placeholder="e.g. Sarah Jenkins (Engineering Manager)"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="interviewer_email">
                Interviewer Email
              </label>
              <input
                id="interviewer_email"
                type="email"
                name="interviewer_email"
                value={form.interviewer_email}
                onChange={onChange}
                className={`form-control ${errors.interviewer_email ? 'error' : ''}`}
                placeholder="e.g. sarah@company.com"
              />
              <FieldError message={errors.interviewer_email} />
            </div>

            <div className="form-group form-grid-full">
              <label className="form-label" htmlFor="interview_location">
                Interview Location or Meeting Link
              </label>
              <input
                id="interview_location"
                type="text"
                name="interview_location"
                value={form.interview_location}
                onChange={onChange}
                className="form-control"
                placeholder="https://meet.google.com/... or 123 Market St, Suite 400"
              />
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
                placeholder="Topics to review, questions to ask, or post-interview feedback..."
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 4 – Interview Result */}
      <section className="form-section-card" aria-labelledby="section-result">
        <div className="form-section-header">
          <span className="form-section-icon">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <h2 id="section-result" className="form-section-title">
              Interview Result
            </h2>
            <p className="form-section-subtitle">
              Track the current status or outcome of this interview round
            </p>
          </div>
        </div>

        <div className="form-section-body">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="result">
                Interview Status / Result
              </label>
              <select
                id="result"
                name="result"
                value={form.result}
                onChange={onChange}
                className="form-control"
              >
                {INTERVIEW_RESULTS.map(res => (
                  <option key={res} value={res}>
                    {res}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Form Action Bar */}
      <div className="form-actions-bar">
        <span className="form-actions-hint">Fields marked with * are required.</span>

        <div className="form-actions-buttons">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={16} />
            <span>{saving ? savingLabel : submitLabel}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
