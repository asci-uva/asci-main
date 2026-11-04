import React from "react";
import TaskCard from "./TaskCard";

const SECTIONS = [
  { key: "active", label: "Active", match: (task) => task.window_status === "active" && !task.my_progress.completed },
  { key: "upcoming", label: "Upcoming", match: (task) => task.window_status === "upcoming" && !task.my_progress.completed },
  { key: "completed", label: "Completed", match: (task) => task.my_progress.completed },
  { key: "ended", label: "Ended", match: (task) => task.window_status === "ended" && !task.my_progress.completed },
];

function MyTasks({ tasks, sources, totalPoints, loaded, error, onRetry }) {
  if (error)
    return (
      <div className="alert alert-danger d-flex justify-content-between align-items-center mb-0">
        <span>Failed to load Tasks.</span>
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRetry}>Retry</button>
      </div>
    );
  if (!loaded) return <h5 className="mb-0">Loading…</h5>;

  return (
    <>
      <h4 className="mb-3">Total points: {totalPoints}</h4>

      {SECTIONS.map(({ key, label, match }) => {
        const sectionTasks = tasks.filter(match);
        return (
          <section key={key} className="mb-4">
            <h5>{label}</h5>
            {sectionTasks.length === 0 ? (
              <p className="text-muted mb-0">None</p>
            ) : (
              <div className="row row-cols-1 row-cols-lg-2 g-3">
                {sectionTasks.map((task) => (
                  <div className="col" key={task.id}>
                    <TaskCard task={task} sourceLabel={sources[task.source] ?? task.source} />
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}

export default MyTasks;
