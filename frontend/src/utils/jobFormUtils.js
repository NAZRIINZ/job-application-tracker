// Shared helpers, options, validation, and payload mapping for AddJob & EditJob

export const STATUS_OPTIONS = [
  { value: 'Wishlist', label: 'Saved Jobs' },
  { value: 'Applied', label: 'Applied' },
  { value: 'Interview', label: 'Interview' },
  { value: 'Offer Received', label: 'Offer Received' },
  { value: 'Rejected', label: 'Rejected' },
]

export const JOB_TYPE_OPTIONS = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Freelance',
]

export const WORK_MODE_OPTIONS = [
  'On-site',
  'Hybrid',
  'Remote',
]

export function todayISO() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function toInputDate(dateValue) {
  if (!dateValue) return ''
  if (typeof dateValue === 'string') {
    if (dateValue.includes('T')) {
      const date = new Date(dateValue)
      if (!isNaN(date.getTime())) return date.toISOString().slice(0, 10)
    }
    return dateValue.slice(0, 10)
  }
  if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
    return dateValue.toISOString().slice(0, 10)
  }
  return ''
}

export function isValidUrl(str) {
  try {
    const url = new URL(str)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function createInitialJobForm() {
  return {
    job_title: '',
    company_name: '',
    job_type: '',
    work_mode: '',
    location: '',
    salary: '',
    application_date: todayISO(),
    status: 'Applied',
    job_description: '',
    job_link: '',
    follow_up_date: '',
    notes: '',
    additional_details: '',
  }
}

export function validateJobForm(form) {
  const errs = {}
  if (!form.job_title.trim()) {
    errs.job_title = 'Job title is required.'
  }
  if (!form.company_name.trim()) {
    errs.company_name = 'Company name is required.'
  }
  if (!form.application_date) {
    errs.application_date = 'Application date is required.'
  }
  if (!STATUS_OPTIONS.some(s => s.value === form.status)) {
    errs.status = 'Please select a valid application status.'
  }
  if (form.job_link.trim() && !isValidUrl(form.job_link.trim())) {
    errs.job_link = 'Please enter a valid URL starting with https:// or http://'
  }
  return errs
}

const META_MARKERS = [
  { key: 'job_type', label: 'Job Type' },
  { key: 'work_mode', label: 'Work Mode' },
  { key: 'job_description', label: 'Job Description' },
  { key: 'additional_details', label: 'Additional Details' },
]

/**
 * Packs optional extended UI fields into `notes` only when populated,
 * keeping the existing MySQL JobApplications schema unchanged.
 */

export function serializeJobPayload(form) {
    return {
        company_name: form.company_name.trim(),
        job_title: form.job_title.trim(),
        job_type: (form.job_type || '').trim(),
        work_mode: (form.work_mode || '').trim(),
        location: form.location.trim(),
        salary: form.salary.trim(),
        application_date: form.application_date,
        status: form.status,
        job_description: (form.job_description || '').trim(),
        job_link: form.job_link.trim(),
        follow_up_date: form.follow_up_date,
        notes: (form.notes || '').trim(),
        additional_details: (form.additional_details || '').trim(),
    }
}


/**
 * Parses a JobApplications API record into the 3-section form state,
 * preserving plain notes from legacy records.
 */

export function parseJobToForm(job) {
    const rawNotes = job.notes || ''

    const extracted = {
        job_type: '',
        work_mode: '',
        job_description: '',
        additional_details: '',
    }

    // Support older records where fields were stored in notes.
    const markerRegex =
        /\[(Job Type|Work Mode|Job Description|Additional Details)\]\r?\n([\s\S]*?)(?=\r?\n\r?\n\[(?:Job Type|Work Mode|Job Description|Additional Details)\]\r?\n|$)/g

    let plainNotes = rawNotes
    const matches = [...rawNotes.matchAll(markerRegex)]

    if (matches.length > 0) {
        plainNotes = rawNotes.slice(0, matches[0].index).trim()

        for (const match of matches) {
            const meta = META_MARKERS.find(item => item.label === match[1])
            if (meta) {
                extracted[meta.key] = match[2].trim()
            }
        }
    }

    return {
        job_title: job.job_title || '',
        company_name: job.company_name || '',

        job_type: job.job_type || extracted.job_type,
        work_mode: job.work_mode || extracted.work_mode,

        location: job.location || '',
        salary: job.salary || '',
        application_date: toInputDate(job.application_date),
        status: job.status || 'Applied',

        job_description: job.job_description || extracted.job_description,

        job_link: job.job_link || '',
        follow_up_date: toInputDate(job.follow_up_date),

        notes: plainNotes,

        additional_details:
            job.additional_details || extracted.additional_details,
    }
}

