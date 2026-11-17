import React, { useEffect, useState } from "react";

function clamp(value, max) {
  return Math.min(Math.max(Math.round(value), 0), max);
}

function MinPointsSetting({ minPoints, maxPoints, canEdit, onSave }) {
  const initial = Math.min(minPoints, maxPoints);
  const [draft, setDraft] = useState(initial);
  const [text, setText] = useState(String(initial));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(initial);
    setText(String(initial));
  }, [initial]);

  const noPoints = maxPoints === 0;
  const disabled = noPoints || !canEdit || saving;
  const dirty = draft !== minPoints;

  const setValue = (value) => {
    setDraft(value);
    setText(String(value));
  };

  const handleTextChange = (e) => {
    setText(e.target.value);
    const parsed = Number(e.target.value);
    if (e.target.value.trim() !== "" && Number.isInteger(parsed) && parsed >= 0 && parsed <= maxPoints)
      setDraft(parsed);
  };

  const typedValue = () => {
    const parsed = Number(text);
    return text.trim() === "" || Number.isNaN(parsed) ? draft : clamp(parsed, maxPoints);
  };

  const handleTextBlur = () => setValue(typedValue());

  const handleSubmit = (e) => {
    e.preventDefault();
    const value = typedValue();
    setValue(value);
    if (disabled || value === minPoints) return;

    setSaving(true);
    onSave(value).finally(() => setSaving(false));
  };

  let note = null;
  if (noPoints)
    note = <div className="form-text">Add Tasks with points to set a minimum.</div>;
  else if (!canEdit)
    note = <div className="form-text">Only instructors can change the minimum.</div>;

  return (
    <form className="border rounded p-3 mb-4" onSubmit={handleSubmit}>
      <label htmlFor="tasksMinPointsRange" className="form-label fw-semibold mb-0">
        Point Requirement
      </label>
      <div className="form-text mt-0 mb-2">
        Students who earn at least this many points from Tasks are considered done.
      </div>

      {minPoints > maxPoints && maxPoints > 0 && (
        <div className="alert alert-warning py-2 small">
          The saved minimum ({minPoints}) is higher than the {maxPoints} points currently available.
          {canEdit && " Save to lower it."}
        </div>
      )}

      <div className={`d-flex flex-wrap align-items-center gap-3${noPoints ? " opacity-50" : ""}`}>
        <input
          id="tasksMinPointsRange"
          type="range"
          className="form-range flex-grow-1"
          style={{ minWidth: 12 + "rem", width: "auto" }}
          min={0}
          max={maxPoints}
          step={1}
          value={draft}
          onChange={(e) => setValue(Number(e.target.value))}
          disabled={disabled}
        />
        <div className="d-flex align-items-center gap-2 text-nowrap">
          <input
            type="number"
            className="form-control form-control-sm"
            style={{ width: 5.5 + "rem" }}
            min={0}
            max={maxPoints}
            step={1}
            value={text}
            onChange={handleTextChange}
            onBlur={handleTextBlur}
            disabled={disabled}
            aria-label="Minimum points"
          />
          <span className="text-muted">/ {maxPoints} points</span>
        </div>
        {canEdit && (
          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={disabled || !dirty}>
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setValue(initial)}
              disabled={disabled || draft === initial}
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {note}
    </form>
  );
}

export default MinPointsSetting;
