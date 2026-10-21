export const AWARD_MODE_LABELS = {
  completion: "On completion",
  partial_credit: "Partial credit",
};

const STATUS_BADGES = {
  active: { label: "Active", className: "bg-success" },
  upcoming: { label: "Upcoming", className: "bg-info text-dark" },
  ended: { label: "Ended", className: "bg-secondary" },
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
  if (!task.start_at && !task.end_at) return "Always open";
  if (!task.end_at) return `${formatTaskDate(task.start_at)} – No end date`;
  if (!task.start_at) return `Until ${formatTaskDate(task.end_at)}`;

  return `${formatTaskDate(task.start_at)} – ${formatTaskDate(task.end_at)}`;
}
