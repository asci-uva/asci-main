import React from "react";
import TaskCard from "./TaskCard";

const SECTIONS = [
  { key: "active", label: "Active", match: (task) => task.window_status === "active" && !task.my_progress.completed },
  { key: "upcoming", label: "Upcoming", match: (task) => task.window_status === "upcoming" && !task.my_progress.completed },
  { key: "completed", label: "Completed", match: (task) => task.my_progress.completed },
  { key: "ended", label: "Ended", match: (task) => task.window_status === "ended" && !task.my_progress.completed },
];


function PointsProgress({ totalPoints, minPoints, maxPoints }) {
  const done = totalPoints >= minPoints;
  const fillPercent = Math.min(totalPoints / maxPoints, 1) * 100;
  const minPercent = Math.min(minPoints / maxPoints, 1) * 100;

  return (
    <div className="mb-4">
      <div className="d-flex flex-wrap align-items-baseline gap-2 mb-2">
        <h4 className="mb-0">
          <b>{totalPoints}</b> / {minPoints} Points Required
        </h4>
        {done && (
          <span className="text-success fw-semibold">
            <i className="bi-check-circle-fill me-1"></i>Done
          </span>
        )}
      </div>

      <div className="d-flex align-items-center gap-3">
        <div className="position-relative flex-grow-1">
          <div
            className="progress"
            style={{ height: 12 + "px" }}
            role="progressbar"
            aria-label="Points earned"
            aria-valuenow={totalPoints}
            aria-valuemin="0"
            aria-valuemax={maxPoints}
          >
            <div
              className={`progress-bar${done ? " bg-success" : ""}`}
              style={{ width: fillPercent + "%" }}
            ></div>
          </div>
          <div
            className="position-absolute rounded"
            style={{
              top: -4 + "px",
              bottom: -4 + "px",
              left: minPercent + "%",
              width: 2 + "px",
              transform: "translateX(-50%)",
              backgroundColor: "var(--bs-body-color)",
            }}
            title={`Minimum: ${minPoints} points`}
            role="img"
            aria-label={`Minimum: ${minPoints} points`}
          ></div>
        </div>
        <span className="text-muted text-nowrap">{maxPoints} Total Points</span>
      </div>
    </div>
  );
}

function MyTasks({ tasks, sources, lastUploads, enabledTools, totalPoints, minPoints, maxPoints, loaded, error, onRetry }) {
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
      {minPoints > 0 && maxPoints > 0 ? (
        <PointsProgress totalPoints={totalPoints} minPoints={minPoints} maxPoints={maxPoints} />
      ) : (
        <h4 className="mb-3">Total points: {totalPoints}</h4>
      )}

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
                    <TaskCard
                      task={task}
                      sourceLabel={sources[task.source] ?? task.source}
                      lastUploads={lastUploads}
                      enabledTools={enabledTools}
                    />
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
