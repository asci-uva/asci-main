export const AWARD_MODE_LABELS = {
  completion: "On completion",
  partial_credit: "Partial credit",
};

const STATUS_BADGES = {
  active: { label: "Active", className: "bg-success" },
  upcoming: { label: "Upcoming", className: "bg-info text-dark" },
  ended: { label: "Inactive", className: "bg-secondary" },
};

export function statusBadge(windowStatus) {
  return STATUS_BADGES[windowStatus] ?? { label: windowStatus, className: "bg-secondary" };
}

export function formatTaskDate(value) {
  const date = new Date(value.replace(" ", "T"));
  if (isNaN(date.getTime())) return value;

  const options = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";

  return date.toLocaleString(undefined, options);
}

export function formatWindow(task) {
  const start = task.start_at ? formatTaskDate(task.start_at) : "No start date";
  const end = task.end_at ? formatTaskDate(task.end_at) : "No end date";

  return `${start} – ${end}`;
}

export const PIAZZA_SOURCES = ["piazza", "piazza_endorsements"];

const UPLOAD_TOOL_BY_SOURCE = {
  piazza: "piazza",
  piazza_endorsements: "piazza",
  assignments_on_time: "gradescope",
};

export function uploadToolFor(source) {
  return UPLOAD_TOOL_BY_SOURCE[source] ?? null;
}

function latestDate(dates) {
  let latest = null;
  dates.forEach((date) => {
    const time = date ? new Date(date).getTime() : NaN;
    if (!isNaN(time) && (latest === null || time > new Date(latest).getTime())) latest = date;
  });

  return latest;
}

export function lastUpdatedFor(source, lastUploads) {
  if (source === "assignments_on_time")
    return latestDate([lastUploads.gradescope, lastUploads.canvas_assignments]);

  const tool = uploadToolFor(source);
  return tool === null ? null : lastUploads[tool] ?? null;
}

export function assignmentsLastUpdate(lastUploads, enabledTools) {
  const canvas = Boolean(enabledTools.canvas);
  const gradescope = Boolean(enabledTools.gradescope);

  if (gradescope && !canvas)
    return { label: "Gradescope last uploaded", at: lastUploads.gradescope ?? null };
  if (canvas && !gradescope)
    return { label: "Canvas LMS last synced", at: lastUploads.canvas_assignments ?? null };

  return {
    label: canvas ? "Assignments last updated (Canvas LMS, Gradescope)" : "Assignments last updated",
    at: latestDate([lastUploads.gradescope, lastUploads.canvas_assignments]),
  };
}
