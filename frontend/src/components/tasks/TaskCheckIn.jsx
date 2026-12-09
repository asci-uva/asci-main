import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import { postCommand } from "../utils/postCommand";
import { errorMessage } from "../utils/errorMessage";

const MESSAGE_MS = 3000;

function displayName(student) {
  return student.pname || student.fname || student.computing_id;
}

function TaskCheckIn({ url, documentRoot }) {
  const { checkIn, setCheckIn, getCourse } = useUser();
  const navigate = useNavigate();
  const { task, courseId, staffUserid } = checkIn;
  const course = getCourse();

  const [computingId, setComputingId] = useState("");
  const [message, setMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const focusInput = () => {
    if (inputRef.current !== null) inputRef.current.focus();
  };

  const show = (next, clearInput) => {
    setMessage(next);
    if (clearInput) setComputingId("");
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setMessage(null);
      setComputingId("");
      focusInput();
    }, MESSAGE_MS);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const id = computingId.trim();
    if (id === "" || submitting) return;

    setSubmitting(true);
    postCommand(url, {
      asciCourseId: courseId,
      command: "awardManualTask",
      taskId: task.id,
      computingIds: [id],
      awarded: true,
      checkIn: true,
      user: staffUserid
    })
      .then((data) => {
        if (data.success !== "true") {
          show({ kind: "danger", text: errorMessage(data.error, "Check In failed. Please ask a staff member.") }, false);
        } else if (data.changed.length > 0) {
          show({ kind: "success", text: `Thanks, ${displayName(data.changed[0])}! You've earned ${task.title}.` }, true);
        } else if (data.unchanged.length > 0) {
          show({ kind: "info", text: `${displayName(data.unchanged[0])}, you've already checked in.` }, true);
        } else {
          show({ kind: "warning", text: "That computing ID isn't in this course. Please check it and try again." }, false);
        }
      })
      .catch((err) => {
        console.log(err);
        show({ kind: "danger", text: "Couldn't reach the server. Please ask a staff member." }, false);
      })
      .finally(() => {
        setSubmitting(false);
        setTimeout(focusInput, 0);
      });
  };

  const exitCheckIn = () => {
    clearTimeout(timerRef.current);
    setCheckIn(null);
    navigate(`${documentRoot}/tasks`);
  };

  const icons = { success: "bi-check-circle-fill", info: "bi-info-circle-fill", warning: "bi-exclamation-triangle-fill", danger: "bi-x-circle-fill" };

  return (
    <div className="container-fluid min-vh-100 d-flex flex-column pb-5">
      <div className="d-flex justify-content-between align-items-center py-3">
        <span className="text-muted">
          {course ? `${course.mnemonic} ${course.number} ${course.name}` : ""}
        </span>
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={exitCheckIn}>
          <i className="bi-box-arrow-left me-1"></i>Exit Check In
        </button>
      </div>

      <div className="flex-grow-1 d-flex align-items-center justify-content-center">
        <div className="text-center w-100" style={{ maxWidth: "36rem" }}>
          <i className="bi-award text-primary" style={{ fontSize: "4rem" }}></i>
          <h1 className="mt-2">{task.title}</h1>
          {task.description && <p className="lead text-muted">{task.description}</p>}

          <form className="mt-4" onSubmit={handleSubmit}>
            <label htmlFor="checkin-computing-id" className="form-label fs-5">
              Enter your computing ID
            </label>
            <div className="d-flex gap-2">
              <input
                id="checkin-computing-id"
                ref={inputRef}
                type="text"
                className="form-control form-control-lg text-center"
                value={computingId}
                onChange={(e) => setComputingId(e.target.value)}
                autoFocus
                autoComplete="off"
                autoCapitalize="none"
                spellCheck="false"
                disabled={submitting}
              />
              <button
                type="submit"
                className="btn btn-primary btn-lg text-nowrap"
                disabled={submitting || computingId.trim() === ""}
              >
                Check In
              </button>
            </div>
          </form>

          <div className="mt-4" style={{ minHeight: "4rem" }} aria-live="polite">
            {message && (
              <div className={`alert alert-${message.kind} fs-5 mb-0`} role="status">
                <i className={`${icons[message.kind]} me-2`}></i>{message.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TaskCheckIn;
