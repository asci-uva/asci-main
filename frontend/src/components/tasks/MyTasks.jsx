import React from "react";
import TaskCard from "./TaskCard";

const SECTIONS = [
  { status: "active", label: "Active" },
  { status: "upcoming", label: "Upcoming" },
  { status: "ended", label: "Ended" },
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

      {SECTIONS.map(({ status, label }) => {
        const sectionTasks = tasks.filter((task) => task.window_status === status);
        return (
          <section key={status} className="mb-4">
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
