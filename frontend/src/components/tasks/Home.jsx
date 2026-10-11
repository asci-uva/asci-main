import React, { useState } from "react";
import { useUser } from "../context/UserContext";
import { isStaffRole } from "../utils/roles";

function Home(props) {
  const { getCourse, getCourseSettings } = useUser();
  const course = getCourse();
  const settings = getCourseSettings();
  const isStaff = isStaffRole(course.role);
  const tasksEnabled = settings?.tasks_enabled === "t";

  const [sidebarOpen, setSidebarOpen] = useState("sidebar-visible");
  const [sidebarCol, setSidebarCol] = useState("col-md-3");
  const [contentCol, setContentCol] = useState("page-container col-md-9");

  const tabs = [];

  if (isStaff) {
    tabs.push({ key: "tasks", label: "Tasks", content: null });
  } else {
    tabs.push({ key: "my-tasks", label: "My Tasks", content: null });
  }

  const handleCollapse = () => {
    if (sidebarOpen === "sidebar-visible") {
      setSidebarCol("col-md-1");
      setContentCol("page-container col-md-11");
      setSidebarOpen("sidebar-hidden");
    } else {
      setSidebarCol("col-md-3");
      setContentCol("page-container col-md-9");
      setSidebarOpen("sidebar-visible");
    }
  };

  return (
    <>
      <div className="container-fluid page-width">
        <div className="row g-0">
          <div className={sidebarCol}>
            <div className="sidebar">
              <div className={sidebarOpen}>
                <h1><i className="bi-list-check big-icon"></i></h1>
                <h2>Tasks</h2>
                <p>
                  {isStaff
                    ? "Manage the Tasks students complete for points and track their progress."
                    : "Complete Tasks to earn points in this course."}
                </p>
              </div>
              <button type="button" className="sidebar-button" onClick={handleCollapse}><i className="bi-arrows-collapse-vertical"></i></button>
            </div>
          </div>

          <div className={contentCol}>
            <h3 className="mb-3">Course: {course.mnemonic} {course.number} - {course.name} ({course.semester})</h3>

            <div className="card">
              {settings == null ? (
                <div className="card-body">
                  <h5 className="mb-0">Loading…</h5>
                </div>
              ) : !tasksEnabled ? (
                <div className="card-body">
                  <h5 className="mb-0">Tasks are not enabled for this course.</h5>
                </div>
              ) : (
                <>
                  <div className="card-header">
                    <ul className="nav nav-tabs card-header-tabs" id="tasks-tab" role="tablist">
                      {tabs.map((tab, idx) => (
                        <li className="nav-item" role="presentation" key={tab.key}>
                          <button
                            className={`nav-link ${idx === 0 ? "active" : ""}`}
                            id={`tasks-${tab.key}-tab`}
                            data-bs-toggle="pill"
                            data-bs-target={`#tasks-${tab.key}`}
                            type="button"
                            role="tab"
                            aria-controls={`tasks-${tab.key}`}
                            aria-selected={idx === 0}
                          >
                            {tab.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="tab-content card-body" id="tasks-tabContent">
                    {tabs.map((tab, idx) => (
                      <div
                        className={`tab-pane fade ${idx === 0 ? "show active" : ""}`}
                        id={`tasks-${tab.key}`}
                        role="tabpanel"
                        aria-labelledby={`tasks-${tab.key}-tab`}
                        key={tab.key}
                      >
                        <div className="col-md-12 my-auto">{tab.content}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default Home;
