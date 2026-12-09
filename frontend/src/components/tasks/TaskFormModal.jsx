import React, { useEffect, useMemo, useState } from "react";
import { PIAZZA_SOURCES } from "./taskFormat";

const TITLE_MAX = 200;
const NO_SOURCE_RULES = {};
const TARGET_LABELS = {
  queue: "Visits needed",
  piazza: "Posts needed",
  piazza_endorsements: "Endorsements needed",
  assignments_on_time: "Assignments needed",
};
const PIAZZA_UPDATE_HINT = "Progress updates each time a Piazza export is uploaded in Course Tools.";
const WINDOW_HINTS = {
  manual: "Check In is only available while the Task is active.",
  piazza: `Only posts inside this window count. ${PIAZZA_UPDATE_HINT}`,
  piazza_endorsements: `Only endorsed posts written inside this window count. ${PIAZZA_UPDATE_HINT}`,
  assignments_on_time:
    "Only assignments due inside this window count. Progress updates each time a Gradescope CSV is uploaded or assignments are synced from Canvas.",
};
const DEFAULT_WINDOW_HINT =
  "Only activity inside this window counts, including activity from before the Task was created.";
const DEFAULT_TARGET_LABEL = "Progress needed";

function targetLabel(source) {
  return TARGET_LABELS[source] ?? DEFAULT_TARGET_LABEL;
}

function toInputDate(value) {
  return value ? value.slice(0, 16).replace(" ", "T") : "";
}

function fromInputDate(inputValue, original) {
  if (inputValue === "") return null;
  if (original && toInputDate(original) === inputValue) return original;

  return inputValue.replace("T", " ") + ":00";
}

function applyRules(form, sourceRules) {
  const fixed = sourceRules[form.source];
  if (!fixed) return form;

  const next = { ...form };
  if (fixed.target_count !== undefined) next.target_count = String(fixed.target_count);
  if (fixed.award_mode !== undefined) next.award_mode = fixed.award_mode;
  return next;
}

function emptyForm(sources, sourceRules) {
  return applyRules({
    title: "",
    description: "",
    source: Object.keys(sources)[0] ?? "",
    target_count: "1",
    points: "10",
    award_mode: "completion",
    start_at: "",
    end_at: "",
  }, sourceRules);
}

function formFromTask(task) {
  return {
    title: task.title,
    description: task.description,
    source: task.source,
    target_count: String(task.target_count),
    points: String(task.points),
    award_mode: task.award_mode,
    start_at: toInputDate(task.start_at),
    end_at: toInputDate(task.end_at),
  };
}

function isWholeNumber(value, min) {
  return /^\d+$/.test(value.trim()) && Number(value) >= min && Number(value) <= 2147483647;
}

function validate(form, sources, targetFixed) {
  const errors = {};
  const title = form.title.trim();

  if (title === "" || title.length > TITLE_MAX)
    errors.title = `Title must be between 1 and ${TITLE_MAX} characters`;
  if (!(form.source in sources)) errors.source = "Choose a source";
  if (!targetFixed && !isWholeNumber(form.target_count, 1))
    errors.target_count = `${targetLabel(form.source)} must be a whole number of at least 1`;
  if (!isWholeNumber(form.points, 0)) errors.points = "Points must be a whole number of at least 0";
  if (form.start_at !== "" && form.end_at !== "" && form.start_at >= form.end_at)
    errors.end_at = "End must be after the start";

  return errors;
}

function optionsFor(sources, creatableSources, task) {
  if (task || creatableSources === null) return sources;

  return Object.fromEntries(Object.entries(sources).filter(([key]) => creatableSources.includes(key)));
}

function TaskFormModal({
  show, task, sources, sourceRules = NO_SOURCE_RULES, creatableSources = null, onCancel, onSave,
}) {
  const options = useMemo(
    () => optionsFor(sources, creatableSources, task),
    [sources, creatableSources, task]
  );
  const [form, setForm] = useState(() => emptyForm(options, sourceRules));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setForm(task ? formFromTask(task) : emptyForm(options, sourceRules));
    setErrors({});
    setSaving(false);
  }, [show, task, options, sourceRules]);

  if (!show) return null;

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const setSource = (e) =>
    setForm((prev) => applyRules({ ...prev, source: e.target.value }, sourceRules));

  const fixed = sourceRules[form.source] ?? {};
  const targetFixed = fixed.target_count !== undefined;
  const awardFixed = fixed.award_mode !== undefined;
  const piazzaOff =
    task === null && PIAZZA_SOURCES.some((key) => key in sources && !(key in options));

  const handleSubmit = (e) => {
    e.preventDefault();

    const found = validate(form, options, targetFixed);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    onSave({
      title: form.title.trim(),
      description: form.description.trim(),
      source: form.source,
      target_count: Number(form.target_count),
      points: Number(form.points),
      award_mode: form.award_mode,
      start_at: fromInputDate(form.start_at, task?.start_at),
      end_at: fromInputDate(form.end_at, task?.end_at),
    }).finally(() => setSaving(false));
  };

  const invalid = (field) => (errors[field] ? " is-invalid" : "");
  const feedback = (field) =>
    errors[field] ? <div className="invalid-feedback">{errors[field]}</div> : null;

  const dateField = (field, label) => (
    <div className="col-md-6">
      <div className="d-flex justify-content-between align-items-baseline">
        <label htmlFor={`task-${field}`} className="form-label">{label}</label>
        {form[field] !== "" && (
          <button
            type="button"
            className="btn btn-link btn-sm p-0"
            onClick={() => setForm((prev) => ({ ...prev, [field]: "" }))}
          >
            Clear
          </button>
        )}
      </div>
      <input
        id={`task-${field}`}
        type="datetime-local"
        className={"form-control" + invalid(field)}
        value={form[field]}
        onChange={set(field)}
      />
      {feedback(field)}
    </div>
  );

  return (
    <div className="modal show d-block" tabIndex="-1">
      <div className="modal-dialog modal-lg">
        <form className="modal-content" onSubmit={handleSubmit} noValidate>
          <div className="modal-header">
            <h5 className="modal-title">{task ? "Edit Task" : "New Task"}</h5>
          </div>
          <div className="modal-body">
            <div className="mb-3">
              <label htmlFor="task-title" className="form-label">Title</label>
              <input
                id="task-title"
                type="text"
                className={"form-control" + invalid("title")}
                maxLength={TITLE_MAX}
                value={form.title}
                onChange={set("title")}
                autoFocus
              />
              {feedback("title")}
            </div>

            <div className="mb-3">
              <label htmlFor="task-description" className="form-label">Description</label>
              <textarea
                id="task-description"
                className="form-control"
                rows="3"
                value={form.description}
                onChange={set("description")}
              />
            </div>

            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <label htmlFor="task-source" className="form-label">Source</label>
                <select
                  id="task-source"
                  className={"form-select" + invalid("source")}
                  value={form.source}
                  onChange={setSource}
                  disabled={task !== null}
                >
                  {Object.entries(options).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
                {feedback("source")}
                {task !== null && (
                  <div className="form-text">Source can't be changed after creation.</div>
                )}
                {piazzaOff && (
                  <div className="form-text">Turn on Piazza in Course Tools to count Piazza activity.</div>
                )}
              </div>
              {!targetFixed && (
                <div className="col-md-3">
                  <label htmlFor="task-target" className="form-label">{targetLabel(form.source)}</label>
                  <input
                    id="task-target"
                    type="number"
                    min="1"
                    step="1"
                    className={"form-control" + invalid("target_count")}
                    value={form.target_count}
                    onChange={set("target_count")}
                  />
                  {feedback("target_count")}
                </div>
              )}
              <div className="col-md-3">
                <label htmlFor="task-points" className="form-label">Points</label>
                <input
                  id="task-points"
                  type="number"
                  min="0"
                  step="1"
                  className={"form-control" + invalid("points")}
                  value={form.points}
                  onChange={set("points")}
                />
                {feedback("points")}
              </div>
            </div>

            {!awardFixed && (
              <div className="mb-3">
                <div className="form-label">Award type</div>
                <div className="form-check form-check-inline">
                  <input
                    id="task-award-completion"
                    className="form-check-input"
                    type="radio"
                    name="task-award-mode"
                    value="completion"
                    checked={form.award_mode === "completion"}
                    onChange={set("award_mode")}
                  />
                  <label className="form-check-label" htmlFor="task-award-completion">
                    On completion
                  </label>
                </div>
                <div className="form-check form-check-inline">
                  <input
                    id="task-award-partial-credit"
                    className="form-check-input"
                    type="radio"
                    name="task-award-mode"
                    value="partial_credit"
                    checked={form.award_mode === "partial_credit"}
                    onChange={set("award_mode")}
                  />
                  <label className="form-check-label" htmlFor="task-award-partial-credit">
                    Partial credit
                  </label>
                </div>
              </div>
            )}

            <div className="row g-3">
              {dateField("start_at", "Start (optional)")}
              {dateField("end_at", "End (optional)")}
            </div>
            <div className="form-text">
              {WINDOW_HINTS[form.source] ?? DEFAULT_WINDOW_HINT}
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : task ? "Save" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default TaskFormModal;
