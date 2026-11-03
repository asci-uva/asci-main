import React, { useState } from "react";
import ConfirmModal from "../utils/ConfirmModal";
import TaskFormModal from "./TaskFormModal";
import { AWARD_MODE_LABELS, formatWindow, statusBadge } from "./taskFormat";

function TaskList({
  tasks, sources, loaded, error, onRetry, isInstructor, onSave, onDelete, selectedTaskId, onSelect, onExport, exportReady,
}) {
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const handleSave = (fields) =>
    onSave(editing.task ?? null, fields).then((saved) => {
      if (saved) setEditing(null);
    });

  const handleDelete = () => {
    const task = deleting;
    setDeleting(null);
    onDelete(task);
  };

  let body;
  if (error) {
    body = (
      <div className="alert alert-danger d-flex justify-content-between align-items-center mb-0">
        <span>Failed to load Tasks.</span>
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRetry}>Retry</button>
      </div>
    );
  } else if (!loaded) {
    body = <h5 className="mb-0">Loading…</h5>;
  } else if (tasks.length === 0) {
    body = (
      <p className="text-muted mb-0">
        No Tasks yet.{isInstructor && " Use New Task to create one."}
      </p>
    );
  } else {
    body = (
      <div className="table-responsive">
        <table className="table table-striped table-hover table-sm align-middle mb-0">
          <thead>
            <tr>
              <th>Title</th>
              <th>Source</th>
              <th>Progress needed</th>
              <th>Points</th>
              <th>Award</th>
              <th>Window</th>
              <th>Status</th>
              {isInstructor && <th></th>}
            </tr>
          </thead>
          <tbody className="table-group-divider">
            {tasks.map((task) => {
              const badge = statusBadge(task.window_status);
              return (
                <tr
                  key={task.id}
                  className={task.id === selectedTaskId ? "table-active" : ""}
                  style={{ cursor: "pointer" }}
                  onClick={() => onSelect(task.id)}
                >
                  <td>
                    <b>{task.title}</b>
                    {task.description && <div className="small text-muted">{task.description}</div>}
                  </td>
                  <td>{sources[task.source] ?? task.source}</td>
                  <td>{task.target_count}</td>
                  <td>{task.points}</td>
                  <td>{AWARD_MODE_LABELS[task.award_mode] ?? task.award_mode}</td>
                  <td>{formatWindow(task)}</td>
                  <td><span className={`badge ${badge.className}`}>{badge.label}</span></td>
                  {isInstructor && (
                    <td className="text-nowrap text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary me-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditing({ task });
                        }}
                        aria-label={`Edit ${task.title}`}
                      >
                        <i className="bi-pencil"></i>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleting(task);
                        }}
                        aria-label={`Delete ${task.title}`}
                      >
                        <i className="bi-trash"></i>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      <div className="d-flex justify-content-end gap-2 mb-3">
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={onExport}
          disabled={!exportReady}
        >
          <i className="bi-download me-1"></i>Export CSV
        </button>
        {isInstructor && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing({})}
            disabled={!loaded || error}
          >
            <i className="bi-plus-lg me-1"></i>New Task
          </button>
        )}
      </div>

      {body}
      {loaded && !error && tasks.length > 0 && selectedTaskId == null && (
        <p className="text-muted small mt-2 mb-0">Select a Task to see each student's progress.</p>
      )}

      <TaskFormModal
        show={editing !== null}
        task={editing?.task ?? null}
        sources={sources}
        onCancel={() => setEditing(null)}
        onSave={handleSave}
      />

      <ConfirmModal
        show={deleting !== null}
        title="Delete Task"
        confirmLabel="Delete"
        confirmClassName="btn-danger"
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
      >
        Delete <b>{deleting?.title}</b>? Every student's progress and points on this Task will be removed.
      </ConfirmModal>
    </>
  );
}

export default TaskList;
