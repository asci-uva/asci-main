import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import ConfirmModal from "../utils/ConfirmModal";
import StudentSearch from "../analytics/StudentSearch";
import { parseCsv } from "../utils/parseGradescopeCsv";
import { errorMessage } from "../utils/errorMessage";

const NO_STUDENTS = [];
const NOT_FOUND_SHOWN = 20;

function fullName(student) {
  return [student.fname, student.lname].filter(Boolean).join(" ");
}

function computingIdsFromCsv(text) {
  const seen = new Set();
  for (const row of parseCsv(text)) {
    for (const cell of row) {
      const id = cell.trim().toLowerCase();
      if (id !== "") seen.add(id);
    }
  }
  return [...seen];
}

function CsvResult({ result }) {
  const notFound = result.not_found;
  const shown = notFound.slice(0, NOT_FOUND_SHOWN);

  return (
    <div className="alert alert-light border mt-3 mb-0 small">
      <div>
        <i className="bi-check-circle-fill text-success me-1"></i>
        Awarded to <b>{result.changed.length}</b> student{result.changed.length === 1 ? "" : "s"}.
      </div>
      {result.unchanged.length > 0 && (
        <div>
          <i className="bi-dash-circle text-muted me-1"></i>
          <b>{result.unchanged.length}</b> already had it.
        </div>
      )}
      {notFound.length > 0 && (
        <div>
          <i className="bi-exclamation-circle text-warning me-1"></i>
          <b>{notFound.length}</b> not in this course: {shown.join(", ")}
          {notFound.length > shown.length && `, and ${notFound.length - shown.length} more`}
        </div>
      )}
    </div>
  );
}

function ManualAwardModal({ show, task, students, progress, progressLoaded, progressError, onAward, onOpenCheckIn, onClose }) {
  const [csvIds, setCsvIds] = useState(null);
  const [csvName, setCsvName] = useState("");
  const [csvInputKey, setCsvInputKey] = useState(0);
  const [csvResult, setCsvResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!show) return;
    setCsvIds(null);
    setCsvName("");
    setCsvInputKey((key) => key + 1);
    setCsvResult(null);
    setSelected(null);
    setConfirmingRemove(false);
    setBusy(false);
  }, [show, task?.id]);

  if (!show || !task) return null;

  const roster = students ?? NO_STUDENTS;
  const earned = (student) => progress?.[student.user_id]?.[task.id]?.completed === true;
  const earnedCount = roster.filter(earned).length;
  const isActive = task.window_status === "active";

  const award = (ids, awarded) => {
    setBusy(true);
    return onAward(task, ids, awarded)
      .then((data) => {
        if (data?.success !== "true") {
          toast.error(errorMessage(data?.error, awarded ? "Failed to award Task" : "Failed to remove award"));
          return null;
        }
        return data;
      })
      .finally(() => setBusy(false));
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    setCsvResult(null);
    if (!file) {
      setCsvIds(null);
      setCsvName("");
      return;
    }

    file
      .text()
      .then((text) => {
        setCsvIds(computingIdsFromCsv(text));
        setCsvName(file.name);
      })
      .catch((err) => {
        console.log(err);
        toast.error("Couldn't read that file");
        setCsvIds(null);
        setCsvName("");
      });
  };

  const awardCsv = () =>
    award(csvIds, true).then((data) => {
      if (!data) return;
      setCsvResult(data);
      setCsvIds(null);
      setCsvName("");
      setCsvInputKey((key) => key + 1);
    });

  const awardSelected = (awarded) =>
    award([selected.computing_id], awarded).then((data) => {
      if (!data) return;
      const name = fullName(selected);
      if (data.changed.length > 0)
        toast.success(awarded ? `Awarded ${task.title} to ${name}` : `Removed ${task.title} from ${name}`);
      else if (data.unchanged.length > 0)
        toast.info(awarded ? `${name} already has ${task.title}` : `${name} didn't have ${task.title}`);
      else
        toast.error(`${name} isn't a student in this course`);
    });

  const confirmRemove = () => {
    setConfirmingRemove(false);
    awardSelected(false);
  };

  let searchBody;
  if (progressError) {
    searchBody = <p className="text-danger mb-0">Failed to load students.</p>;
  } else if (!progressLoaded) {
    searchBody = <p className="text-muted mb-0">Loading students…</p>;
  } else {
    searchBody = (
      <>
        <StudentSearch
          students={roster}
          selected={selected}
          loaded={progressLoaded}
          onSelect={setSelected}
        />
        {selected && (
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="text-muted">{selected.computing_id}</span>
            {earned(selected) ? (
              <>
                <span className="badge bg-success">Earned</span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger ms-auto"
                  onClick={() => setConfirmingRemove(true)}
                  disabled={busy}
                >
                  Remove award
                </button>
              </>
            ) : (
              <>
                <span className="badge bg-secondary">Not earned</span>
                <button
                  type="button"
                  className="btn btn-sm btn-primary ms-auto"
                  onClick={() => awardSelected(true)}
                  disabled={busy}
                >
                  <i className="bi-award me-1"></i>Award
                </button>
              </>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className="modal show d-block" tabIndex="-1">
        <div className="modal-dialog modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h5 className="modal-title">
                  <i className="bi-award text-primary me-2"></i>Award {task.title}
                </h5>
                {progressLoaded && !progressError && (
                  <div className="small text-muted">
                    {earnedCount} of {roster.length} student{roster.length === 1 ? " has" : "s have"} earned this Task
                  </div>
                )}
              </div>
            </div>
            <div className="modal-body">
              <section className="mb-4">
                <h6>Upload CSV</h6>
                <p className="small text-muted mb-2">
                  A CSV of computing IDs. Every cell is read.
                </p>
                <div className="d-flex gap-2 align-items-start flex-wrap">
                  <input
                    key={csvInputKey}
                    type="file"
                    accept=".csv,text/csv"
                    className="form-control"
                    style={{ maxWidth: "24rem" }}
                    onChange={handleFile}
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={awardCsv}
                    disabled={busy || !csvIds || csvIds.length === 0}
                  >
                    {csvIds && csvIds.length > 0
                      ? `Award to ${csvIds.length} ID${csvIds.length === 1 ? "" : "s"}`
                      : "Award"}
                  </button>
                </div>
                {csvIds && csvIds.length === 0 && (
                  <div className="small text-danger mt-2">No computing IDs found in {csvName}.</div>
                )}
                {csvResult && <CsvResult result={csvResult} />}
              </section>

              <section className="mb-4">
                <h6>Find a student</h6>
                {searchBody}
              </section>

              {onOpenCheckIn && (
                <section>
                  <h6>Check In</h6>
                  <p className="small text-muted mb-2">
                    {isActive
                      ? "Opens a full-screen page where students enter their computing ID to earn this Task. Leaving it requires your login."
                      : "Check In is only available while the Task is active."}
                  </p>
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => onOpenCheckIn(task)}
                    disabled={!isActive || busy}
                  >
                    <i className="bi-box-arrow-in-right me-1"></i>Open Check In
                  </button>
                </section>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        show={confirmingRemove}
        title="Remove award"
        confirmLabel="Remove"
        confirmClassName="btn-danger"
        onCancel={() => setConfirmingRemove(false)}
        onConfirm={confirmRemove}
      >
        Remove <b>{task.title}</b> from <b>{selected ? fullName(selected) : ""}</b>? They will lose its {task.points} point{task.points === 1 ? "" : "s"}.
      </ConfirmModal>
    </>
  );
}

export default ManualAwardModal;
