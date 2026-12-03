import React from 'react';
import {
  Bookmark,
  Send,
  Users,
  Award,
  XCircle,
  Check,
  CalendarPlus,
  RotateCcw,
} from 'lucide-react';
import { StatusBadge } from './Layout';
import './ApplicationProgressTracker.css';

export const PROGRESSION_STAGES = [
  {
    value: 'Wishlist',
    label: 'Saved Jobs',
    description: 'Saved for later',
    icon: Bookmark,
    theme: 'wishlist',
  },
  {
    value: 'Applied',
    label: 'Applied',
    description: 'Application submitted',
    icon: Send,
    theme: 'applied',
  },
  {
    value: 'Interview',
    label: 'Interview',
    description: 'Interviewing stage',
    icon: Users,
    theme: 'interview',
  },
  {
    value: 'Offer Received',
    label: 'Offer Received',
    description: 'Offer extended',
    icon: Award,
    theme: 'offer',
  },
];

export default function ApplicationProgressTracker({
  status,
  onStatusChange,
  updating = false,
  onScheduleInterview,
  error = '',
  feedback = '',
}) {
  const isRejected = status === 'Rejected';
  const currentIndex = PROGRESSION_STAGES.findIndex(s => s.value === status);

  function handleSelectStage(nextStatus) {
    if (updating || !onStatusChange || nextStatus === status) return;
    onStatusChange(nextStatus);
  }

  return (
    <section
      className={`app-progress-card ${isRejected ? 'is-rejected' : ''}`}
      aria-label="Application progress tracker"
    >
      {/* Header row with current badge & terminal Rejected action */}
      <div className="app-progress-header">
        <div className="app-progress-title-group">
          <h2 className="app-progress-title">Application Progress</h2>
          <p className="app-progress-subtitle">
            Click any stage below to update this application&apos;s status
          </p>
        </div>

        <div className="app-progress-header-actions">
          <StatusBadge status={status} />

          {!isRejected ? (
            <button
              type="button"
              className="btn-reject-stage"
              onClick={() => handleSelectStage('Rejected')}
              disabled={updating}
              title="Mark application as Rejected"
            >
              <XCircle size={15} />
              <span>Mark as Rejected</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-reopen-stage"
              onClick={() => handleSelectStage('Applied')}
              disabled={updating}
              title="Reopen application to Applied"
            >
              <RotateCcw size={15} />
              <span>Reopen as Applied</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal 4-stage progression stepper */}
      <ol className="app-progress-stepper" role="list">
        {PROGRESSION_STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isCompleted = !isRejected && currentIndex > idx;
          const isCurrent = !isRejected && currentIndex === idx;
          const isUpcoming = isRejected || currentIndex < idx;

          const stateClass = isCompleted
            ? 'is-completed'
            : isCurrent
              ? `is-current theme-${stage.theme}`
              : 'is-upcoming';

          const connectorCompleted = !isRejected && currentIndex > idx;

          return (
            <li key={stage.value} className={`app-progress-step ${stateClass}`}>
              {idx < PROGRESSION_STAGES.length - 1 && (
                <span
                  className={`app-progress-connector ${connectorCompleted ? 'is-filled' : ''}`}
                  aria-hidden="true"
                />
              )}

              <button
                type="button"
                className="app-progress-step-btn"
                onClick={() => handleSelectStage(stage.value)}
                disabled={updating}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span className="app-progress-node">
                  {isCompleted ? <Check size={16} strokeWidth={2.5} /> : <Icon size={16} />}
                </span>

                <span className="app-progress-step-text">
                  <span className="app-progress-step-label">{stage.label}</span>
                  <span className="app-progress-step-desc">
                    {isCurrent
                      ? 'Current stage'
                      : isCompleted
                        ? 'Completed'
                        : stage.description}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Terminal Rejected state banner */}
      {isRejected && (
        <div className="app-progress-rejected-banner" role="status">
          <div className="app-progress-rejected-info">
            <XCircle size={18} className="app-progress-rejected-icon" />
            <div>
              <strong>Application Closed (Rejected)</strong>
              <p>
                This application ended in a terminal state. Select any stage above or reopen it to resume tracking.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Interview scheduling entry point */}
      {status === 'Interview' && onScheduleInterview && (
        <div className="app-progress-interview-callout">
          <div className="app-progress-interview-text">
            <Users size={18} className="app-progress-interview-icon" />
            <div>
              <strong>Interview Stage Active</strong>
              <p>Add an upcoming interview round to your schedule and calendar.</p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onScheduleInterview}
            disabled={updating}
          >
            <CalendarPlus size={16} />
            <span>Schedule Interview</span>
          </button>
        </div>
      )}

      {/* Inline status feedback / error */}
      {error && (
        <p className="app-progress-feedback is-error" role="alert">
          {error}
        </p>
      )}
      {!error && feedback && (
        <p className="app-progress-feedback is-success" role="status">
          {feedback}
        </p>
      )}
    </section>
  );
}
