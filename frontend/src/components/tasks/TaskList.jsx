import React, { useState } from "react";
import ConfirmModal from "../utils/ConfirmModal";
import TaskFormModal from "./TaskFormModal";
import ManualAwardModal from "./ManualAwardModal";
import MinPointsSetting from "./MinPointsSetting";
import LastUploaded from "../utils/LastUploaded";
import { AWARD_MODE_LABELS, assignmentsLastUpdate, formatWindow, statusBadge, uploadToolFor } from "./taskFormat";

const SECTIONS = [
  { status: "active", label: "Active" },
  { status: "upcoming", label: "Upcoming" },
  { status: "ended", label: "Ended" },
];

const COLUMNS = [
  { label: "Title" },
  { label: "Source", width: "14%" },
  { label: "Progress needed", width: "8.75rem" },
  { label: "Points", width: "8%" },
  { label: "Award", width: "12%" },
  { label: "Availability", width: "20%" },
];
const ACTIONS_WIDTH = "9.5rem";

function TaskList({
  tasks, sources, sourceRules, creatableSources, lastUploads, enabledTools, loaded, error, onRetry, isInstructor, onSave, onDelete, onExport, exportReady,
  minPoints, maxPoints, onSaveMinPoints,
  progressData, progressLoaded, progressError, onAward, onOpenCheckIn,
}) {
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [awardingId, setAwardingId] = useState(null);

  const awarding = awardingId === null ? null : tasks.find((task) => task.id === awardingId) ?? null;
  const isManual = (task) => task.source === "manual";
  const updateLines = [];
  if (tasks.some((task) => uploadToolFor(task.source) === "piazza"))
    updateLines.push({ key: "piazza", label: "Piazza last uploaded", at: lastUploads.piazza ?? null });
  if (tasks.some((task) => task.source === "assignments_on_time"))
    updateLines.push({ key: "assignments", ...assignmentsLastUpdate(lastUploads, enabledTools) });
  const showActions = isInstructor || tasks.some(isManual);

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
    body = SECTIONS.map(({ status, label }, idx) => {
      const sectionTasks = tasks.filter((task) => task.window_status === status);
      const badge = statusBadge(status);
      return (
        <section key={status} className={idx < SECTIONS.length - 1 ? "mb-4" : ""}>
          <h5>
            {label}
            <span className={`badge ${badge.className} ms-2`}>{sectionTasks.length}</span>
          </h5>
          {sectionTasks.length === 0 ? (
            <p className="text-muted mb-0">None</p>
          ) : (
            <div className="table-responsive">
              <table
                className="table table-striped table-sm align-middle mb-0"
                style={{ tableLayout: "fixed", minWidth: "56rem" }}
              >
                <colgroup>
                  {COLUMNS.map((column) => <col key={column.label} style={{ width: column.width }} />)}
                  {showActions && <col style={{ width: ACTIONS_WIDTH }} />}
                </colgroup>
                <thead>
                  <tr>
                    {COLUMNS.map((column) => <th key={column.label} className="text-nowrap">{column.label}</th>)}
                    {showActions && <th></th>}
                  </tr>
                </thead>
                <tbody className="table-group-divider">
                  {sectionTasks.map((task) => (
                    <tr key={task.id}>
                      <td>
                        <b>{task.title}</b>
                        {task.description && <div className="small text-muted">{task.description}</div>}
                      </td>
                      <td>{sources[task.source] ?? task.source}</td>
                      <td>{sourceRules[task.source]?.target_count !== undefined ? "—" : task.target_count}</td>
                      <td>{task.points}</td>
                      <td>{AWARD_MODE_LABELS[task.award_mode] ?? task.award_mode}</td>
                      <td>{formatWindow(task)}</td>
                      {showActions && (
                        <td className="text-nowrap text-end">
                          {isManual(task) && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary me-1"
                              onClick={() => setAwardingId(task.id)}
                              aria-label={`Award ${task.title}`}
                              title="Award"
                            >
                              <i className="bi-award"></i>
                            </button>
                          )}
                          {isInstructor && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary me-1"
                                onClick={() => setEditing({ task })}
                                aria-label={`Edit ${task.title}`}
                              >
                                <i className="bi-pencil"></i>
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => setDeleting(task)}
                                aria-label={`Delete ${task.title}`}
                              >
                                <i className="bi-trash"></i>
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      );
    });
  }

  return (
    <>
      <div className="d-flex gap-2 mb-3">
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
        <button
          type="button"
          className="btn btn-outline-secondary ms-auto"
          onClick={onExport}
          disabled={!exportReady}
        >
          <i className="bi-download me-1"></i>Export CSV
        </button>
      </div>

      {loaded && !error && (
        <MinPointsSetting
          minPoints={minPoints}
          maxPoints={maxPoints}
          canEdit={isInstructor}
          onSave={onSaveMinPoints}
        />
      )}

      {loaded && !error && updateLines.length > 0 && (
        <div className="small mb-3">
          {updateLines.map(({ key, label, at }) => (
            <div key={key}>
              <i className="bi-cloud-upload me-1 text-muted"></i>
              <LastUploaded lastUploadedAt={at} label={label} />
            </div>
          ))}
        </div>
      )}

      {body}

      <TaskFormModal
        show={editing !== null}
        task={editing?.task ?? null}
        sources={sources}
        sourceRules={sourceRules}
        creatableSources={creatableSources}
        onCancel={() => setEditing(null)}
        onSave={handleSave}
      />

      <ManualAwardModal
        show={awarding !== null}
        task={awarding}
        students={progressData?.students}
        progress={progressData?.progress}
        progressLoaded={progressLoaded}
        progressError={progressError}
        onAward={onAward}
        onOpenCheckIn={onOpenCheckIn}
        onClose={() => setAwardingId(null)}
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
