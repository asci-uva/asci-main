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

export function isPiazzaSource(source) {
  return PIAZZA_SOURCES.includes(source);
}
