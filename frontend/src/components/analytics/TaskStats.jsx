import React from "react";
import CollapsibleCard from "./CollapsibleCard";
import { AWARD_MODE_LABELS, formatWindow, statusBadge } from "../tasks/taskFormat";

const EMPTY_CELL = { source_count: 0, adjustment: 0, progress: 0, points: 0, completed: false };

function TaskStats(props) {
  const body = () => {
    if (!props.loaded) return <h5 className="mb-0">Loading…</h5>;

    if (props.error || !props.data)
      return <p className="alert alert-warning mb-0">Failed to load Task progress</p>;

    const tasks = props.data.tasks;
    if (tasks.length === 0)
      return <h5 className="mb-0">No Tasks have been created for this course yet.</h5>;

    const cells = props.data.progress[props.student.id] ?? {};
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
                <th>Window</th>
                <th>Progress</th>
                <th>Points</th>
                <th>Award</th>
              </tr>
            </thead>
            <tbody className="table-group-divider">
              {tasks.map((task) => {
                const cell = cellFor(task);
                const badge = statusBadge(task.window_status);
                const percent = Math.round((cell.progress / task.target_count) * 100);

                return (
                  <tr key={task.id}>
                    <td>
                      {task.title}
                      <span className={`badge ${badge.className} ms-2`}>{badge.label}</span>
                    </td>
                    <td className="small">{formatWindow(task)}</td>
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

  return <CollapsibleCard title="Tasks">{body()}</CollapsibleCard>;
}

export default TaskStats;
