import React, { useState } from "react";
import { toast } from "react-toastify";
import { errorMessage } from "../utils/errorMessage";

function formatAdjustment(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${-value}`;
  return "0";
}

function TaskStudents({ task, progressData, loaded, error, onRetry, onAdjust }) {
  const [search, setSearch] = useState("");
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
  const filter = search.trim().toUpperCase();
  const visible = students.filter(
    (student) =>
      filter === "" ||
      [student.computing_id, student.fname, student.lname, `${student.fname} ${student.lname}`]
        .some((field) => (field ?? "").toUpperCase().includes(filter))
  );

  const adjust = (student, cell, delta) => {
    const userId = student.user_id;
    setPending((prev) => ({ ...prev, [userId]: true }));

    onAdjust(task.id, userId, cell.adjustment + delta)
      .then((data) => {
        if (data.success !== "true")
          toast.error(errorMessage(data.error, `Failed to adjust ${student.computing_id}`));
      })
      .catch((e) => {
        console.log(e);
        toast.error(errorMessage(e, `Failed to adjust ${student.computing_id}`));
      })
      .finally(() => setPending((prev) => ({ ...prev, [userId]: false })));
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h5 className="mb-0">Student progress: {task.title}</h5>
        <input
          type="search"
          className="form-control form-control-sm w-auto"
          placeholder="Search students"
          aria-label="Search students"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {students.length === 0 ? (
        <p className="text-muted mb-0">No students are enrolled in this course.</p>
      ) : (
        <div style={{ maxHeight: 500 + "px" }} className="overflow-auto">
          <table className="table table-striped table-hover table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Student</th>
                <th>Computing ID</th>
                <th>From source</th>
                <th>Adjustment</th>
                <th>Progress</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody className="table-group-divider">
              {visible.map((student) => {
                const cell = progressData.progress[student.user_id]?.[task.id] ?? {
                  source_count: 0, adjustment: 0, progress: 0, points: 0, completed: false,
                };
                const busy = pending[student.user_id] === true;
                const minusDisabled = busy || (cell.progress === 0 && cell.adjustment <= -cell.source_count);
                const plusDisabled = busy || cell.progress >= task.target_count;
                const percent = Math.round((cell.progress / task.target_count) * 100);

                return (
                  <tr key={student.user_id}>
                    <td>{student.fname} {student.lname}</td>
                    <td><b>{student.computing_id}</b></td>
                    <td>{cell.source_count}</td>
                    <td className="text-nowrap">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => adjust(student, cell, -1)}
                        disabled={minusDisabled}
                        aria-label={`Decrease ${student.computing_id}'s adjustment`}
                      >
                        <i className="bi-dash"></i>
                      </button>
                      <span className="d-inline-block text-center mx-2" style={{ minWidth: 2 + "em" }}>
                        {formatAdjustment(cell.adjustment)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => adjust(student, cell, 1)}
                        disabled={plusDisabled}
                        aria-label={`Increase ${student.computing_id}'s adjustment`}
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
                        aria-label={`${student.computing_id} progress`}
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
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-muted">No students match “{search}”.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default TaskStudents;
