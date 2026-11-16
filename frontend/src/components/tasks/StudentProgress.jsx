import React, { useState } from "react";
import { toast } from "react-toastify";
import { errorMessage } from "../utils/errorMessage";
import StudentSearch from "../analytics/StudentSearch";
import { AWARD_MODE_LABELS, formatWindow, statusBadge } from "./taskFormat";

const EMPTY_CELL = { source_count: 0, adjustment: 0, progress: 0, points: 0, completed: false };

function formatAdjustment(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${-value}`;
  return "0";
}

function formatAverage(value) {
  return String(Math.round(value * 10) / 10);
}

function StudentProgress({ progressData, loaded, error, onRetry, onAdjust }) {
  const [selectedId, setSelectedId] = useState(null);
  const [pending, setPending] = useState({});

  if (error)
    return (
      <div className="alert alert-danger d-flex justify-content-between align-items-center mb-0">
        <span>Failed to load student progress.</span>
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRetry}>Retry</button>
      </div>
    );
  if (!loaded || !progressData) return <h5 className="mb-0">Loading…</h5>;

  const students = progressData.students;
  const tasks = progressData.tasks;
  const selected = students.find((student) => student.user_id === selectedId) ?? null;

  const adjust = (task, cell, delta) => {
    const userId = selected.user_id;
    const key = `${userId}:${task.id}`;
    setPending((prev) => ({ ...prev, [key]: true }));

    onAdjust(task.id, userId, cell.adjustment + delta)
      .then((data) => {
        if (data.success !== "true")
          toast.error(errorMessage(data.error, `Failed to adjust ${task.title}`));
      })
      .catch((e) => {
        console.log(e);
        toast.error(errorMessage(e, `Failed to adjust ${task.title}`));
      })
      .finally(() => setPending((prev) => ({ ...prev, [key]: false })));
  };

  const progressTable = () => {
    if (tasks.length === 0)
      return <p className="text-muted mb-0">No Tasks have been created for this course yet.</p>;

    const cells = progressData.progress[selected.user_id] ?? {};
    const cellFor = (task) => cells[task.id] ?? EMPTY_CELL;
    const totalPoints = tasks.reduce((sum, task) => sum + cellFor(task).points, 0);
    const completed = tasks.filter((task) => cellFor(task).completed).length;

    return (
      <>
        <p className="mb-3">
          <b>{totalPoints}</b> total points · Completed <b>{completed}</b> of {tasks.length}{" "}
          {tasks.length === 1 ? "Task" : "Tasks"}
        </p>

        <div className="table-responsive">
          <table className="table table-striped table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Task</th>
                <th>Availability</th>
                <th>From source</th>
                <th>Adjustment</th>
                <th>Progress</th>
                <th>Points</th>
                <th>Award</th>
              </tr>
            </thead>
            <tbody className="table-group-divider">
              {tasks.map((task) => {
                const cell = cellFor(task);
                const badge = statusBadge(task.window_status);
                const busy = pending[`${selected.user_id}:${task.id}`] === true;
                const minusDisabled = busy || (cell.progress === 0 && cell.adjustment <= -cell.source_count);
                const plusDisabled = busy || cell.progress >= task.target_count;
                const percent = Math.round((cell.progress / task.target_count) * 100);

                return (
                  <tr key={task.id}>
                    <td>
                      {task.title}
                      <span className={`badge ${badge.className} ms-2`}>{badge.label}</span>
                    </td>
                    <td className="small">{formatWindow(task)}</td>
                    <td>{cell.source_count}</td>
                    <td className="text-nowrap">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => adjust(task, cell, -1)}
                        disabled={minusDisabled}
                        aria-label={`Decrease adjustment for ${task.title}`}
                      >
                        <i className="bi-dash"></i>
                      </button>
                      <span className="d-inline-block text-center mx-2" style={{ minWidth: 2 + "em" }}>
                        {formatAdjustment(cell.adjustment)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => adjust(task, cell, 1)}
                        disabled={plusDisabled}
                        aria-label={`Increase adjustment for ${task.title}`}
                      >
                        <i className="bi-plus"></i>
                      </button>
                    </td>
                    <td style={{ minWidth: 8 + "em" }}>
                      <div className="small">
                        {cell.progress} / {task.target_count}
                        {cell.completed && <i className="bi-check-circle-fill text-success ms-1"></i>}
                      </div>
                      <div
                        className="progress"
                        style={{ height: 6 + "px" }}
                        role="progressbar"
                        aria-label={`${task.title} progress`}
                        aria-valuenow={cell.progress}
                        aria-valuemin="0"
                        aria-valuemax={task.target_count}
                      >
                        <div
                          className={`progress-bar${cell.completed ? " bg-success" : ""}`}
                          style={{ width: percent + "%" }}
                        ></div>
                      </div>
                    </td>
                    <td>{cell.points} / {task.points}</td>
                    <td>{AWARD_MODE_LABELS[task.award_mode] ?? task.award_mode}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  const allStudentsTable = () => {
    if (tasks.length === 0)
      return <p className="text-muted mb-0">No Tasks have been created for this course yet.</p>;
    if (students.length === 0) return null;

    const count = students.length;
    const cellFor = (student, task) => progressData.progress[student.user_id]?.[task.id] ?? EMPTY_CELL;
    const avgPoints =
      students.reduce((sum, student) => sum + (progressData.totals[student.user_id] ?? 0), 0) / count;
    const avgCompleted =
      students.reduce(
        (sum, student) => sum + tasks.filter((task) => cellFor(student, task).completed).length,
        0
      ) / count;

    return (
      <>
        <p className="mb-3">
          <b>{formatAverage(avgPoints)}</b> average total points · Average <b>{formatAverage(avgCompleted)}</b> of{" "}
          {tasks.length} {tasks.length === 1 ? "Task" : "Tasks"} completed
        </p>

        <div className="table-responsive">
          <table className="table table-striped table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Task</th>
                <th>Availability</th>
                <th>Avg points</th>
                <th>Avg completion</th>
              </tr>
            </thead>
            <tbody className="table-group-divider">
              {tasks.map((task) => {
                const badge = statusBadge(task.window_status);
                const taskPoints = students.reduce((sum, student) => sum + cellFor(student, task).points, 0);
                const completedCount = students.filter((student) => cellFor(student, task).completed).length;
                const percent = Math.round((completedCount / count) * 100);

                return (
                  <tr key={task.id}>
                    <td>
                      {task.title}
                      <span className={`badge ${badge.className} ms-2`}>{badge.label}</span>
                    </td>
                    <td className="small">{formatWindow(task)}</td>
                    <td>{formatAverage(taskPoints / count)} / {task.points}</td>
                    <td style={{ minWidth: 10 + "em" }}>
                      <div className="small">
                        {completedCount} / {count} ({percent}%)
                      </div>
                      <div
                        className="progress"
                        style={{ height: 6 + "px" }}
                        role="progressbar"
                        aria-label={`${task.title} completion`}
                        aria-valuenow={completedCount}
                        aria-valuemin="0"
                        aria-valuemax={count}
                      >
                        <div
                          className={`progress-bar${completedCount === count ? " bg-success" : ""}`}
                          style={{ width: percent + "%" }}
                        ></div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  return (
    <>
      <StudentSearch
        students={students}
        selected={selected}
        loaded={loaded}
        allOption
        onSelect={(student) => setSelectedId(student?.user_id ?? null)}
      />

      {selected !== null ? progressTable() : allStudentsTable()}
    </>
  );
}

export default StudentProgress;
