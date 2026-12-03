// Shared helpers, options, validation, and payload mapping for Interviews

export const INTERVIEW_TYPES = [
  'Phone Screen',
  'Technical',
  'HR Round',
  'Final Round',
  'On-site',
  'Video Call',
  'Other',
];

export const INTERVIEW_RESULTS = [
  'Scheduled',
  'Completed',
  'Passed',
  'Failed',
  'Cancelled',
];

const INTERVIEW_META_MARKERS = [
  { key: 'end_time', label: 'End Time' },
  { key: 'interviewer_name', label: 'Interviewer Name' },
  { key: 'interviewer_email', label: 'Interviewer Email' },
  { key: 'interview_location', label: 'Location / Meeting Link' },
];

export function toInputDate(dateStr) {
  if (!dateStr) return '';
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 10);
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function formatInterviewDate(dateStr) {
  if (!dateStr) return '—';
  const key = toInputDate(dateStr);
  if (!key) return '—';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatInterviewTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = String(timeStr).split(':');
  if (h === undefined || m === undefined) return '';
  const date = new Date();
  date.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function createInitialInterviewForm(overrides = {}) {
  return {
    job_id: '',
    interview_date: '',
    start_time: '',
    end_time: '',
    interview_type: 'Phone Screen',
    interviewer_name: '',
    interviewer_email: '',
    interview_location: '',
    notes: '',
    result: 'Scheduled',
    ...overrides,
  };
}

export function parseInterviewToForm(interview) {
  const rawNotes = interview.notes || '';
  const extracted = {
    end_time: '',
    interviewer_name: '',
    interviewer_email: '',
    interview_location: '',
  };

  const markerRegex =
    /\[(End Time|Interviewer Name|Interviewer Email|Location \/ Meeting Link)\]\r?\n([\s\S]*?)(?=\r?\n\r?\n\[(?:End Time|Interviewer Name|Interviewer Email|Location \/ Meeting Link)\]\r?\n|$)/g;

  let plainNotes = rawNotes;
  const matches = [...rawNotes.matchAll(markerRegex)];

  if (matches.length > 0) {
    const firstIndex = matches[0].index;
    plainNotes = rawNotes.slice(0, firstIndex).trim();

    for (const match of matches) {
      const label = match[1];
      const value = match[2].trim();
      const meta = INTERVIEW_META_MARKERS.find(m => m.label === label);
      if (meta) extracted[meta.key] = value;
    }
  }

  return {
    job_id: interview.job_id ? String(interview.job_id) : '',
    interview_date: toInputDate(interview.interview_date),
    start_time: interview.interview_time ? String(interview.interview_time).slice(0, 5) : '',
    end_time: extracted.end_time,
    interview_type: interview.interview_type || 'Phone Screen',
    interviewer_name: extracted.interviewer_name,
    interviewer_email: extracted.interviewer_email,
    interview_location: extracted.interview_location,
    notes: plainNotes,
    result: interview.result || 'Scheduled',
  };
}

export function serializeInterviewPayload(form) {
  const sections = [];
  const plainNotes = (form.notes || '').trim();
  if (plainNotes) sections.push(plainNotes);

  for (const meta of INTERVIEW_META_MARKERS) {
    const val = (form[meta.key] || '').trim();
    if (val) {
      sections.push(`[${meta.label}]\n${val}`);
    }
  }

  return {
    job_id: form.job_id,
    interview_date: form.interview_date,
    interview_time: form.start_time ? form.start_time : null,
    interview_type: form.interview_type || 'Phone Screen',
    result: form.result || 'Scheduled',
    notes: sections.join('\n\n'),
  };
}

export function validateInterviewForm(form, existingInterviews = [], editId = null) {
  const errs = {};

  if (!form.job_id) {
    errs.job_id = 'Please select a linked job application.';
  }

  if (!form.interview_date) {
    errs.interview_date = 'Interview date is required.';
  }

  if (form.start_time && form.end_time && form.end_time <= form.start_time) {
    errs.end_time = 'End time must be after start time.';
  }

  if (form.interviewer_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.interviewer_email.trim())) {
    errs.interviewer_email = 'Please enter a valid email address.';
  }

  if (form.job_id && form.interview_date) {
    const duplicate = existingInterviews.find(item => {
      if (editId && String(item.id) === String(editId)) return false;
      const sameJob = String(item.job_id) === String(form.job_id);
      const sameDate = toInputDate(item.interview_date) === form.interview_date;
      const itemTime = item.interview_time ? String(item.interview_time).slice(0, 5) : '';
      const formTime = form.start_time || '';
      const sameType = (item.interview_type || 'Phone Screen') === (form.interview_type || 'Phone Screen');
      return sameJob && sameDate && itemTime === formTime && sameType;
    });

    if (duplicate) {
      errs.duplicate =
        'A matching interview round already exists for this job on the same date and time.';
    }
  }

  return errs;
}

export function isHttpUrl(value) {
  if (!value) return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}
