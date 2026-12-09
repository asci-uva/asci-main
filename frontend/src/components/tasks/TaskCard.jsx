import React from "react";
import { AWARD_MODE_LABELS, formatWindow, updateLinesFor } from "./taskFormat";
import LastUploaded from "../utils/LastUploaded";

function TaskCard({ task, sourceLabel, lastUploads, enabledTools }) {
  const { progress, points, completed } = task.my_progress;
  const percent = Math.round((progress / task.target_count) * 100);
  const isManual = task.source === "manual";
  const updateLines = updateLinesFor(task.source, lastUploads, enabledTools);

  return (
    <div className="card h-100">
      <div className="card-body d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start gap-2">
          <h5 className="card-title mb-1">{task.title}</h5>
          {completed && <span className="badge bg-success">Completed</span>}
        </div>
        <div className="small text-muted mb-2">
          <i className="bi-calendar-event me-1"></i>{formatWindow(task)}
          <br />
          <i className="bi-link-45deg me-1"></i>{sourceLabel}
          {updateLines.map(({ key, label, at }) => (
            <React.Fragment key={key}>
              <br />
              <i className="bi-arrow-repeat me-1"></i>
              <LastUploaded lastUploadedAt={at} label={label} className="" />
            </React.Fragment>
          ))}
        </div>
        {task.description && <p className="card-text">{task.description}</p>}

        <div className="mt-auto">
          {isManual ? (
            <div className="small mb-2">
              {completed ? (
                <span className="text-success">
                  <i className="bi-check-circle-fill me-1"></i>Earned
                </span>
              ) : (
                <span className="text-muted">
                  <i className="bi-circle me-1"></i>Incomplete
                </span>
              )}
            </div>
          ) : (
            <>
              <div className="d-flex justify-content-between small mb-1">
                <span>Progress</span>
                <span>{progress} / {task.target_count}</span>
              </div>
              <div
                className="progress mb-2"
                role="progressbar"
                aria-label={`${task.title} progress`}
                aria-valuenow={progress}
                aria-valuemin="0"
                aria-valuemax={task.target_count}
              >
                <div
                  className={`progress-bar${completed ? " bg-success" : ""}`}
                  style={{ width: percent + "%" }}
                ></div>
              </div>
            </>
          )}
          <div className="d-flex justify-content-between small">
            <span><b>{points}</b> / {task.points} points</span>
            <span className="text-muted">{AWARD_MODE_LABELS[task.award_mode] ?? task.award_mode}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TaskCard;
