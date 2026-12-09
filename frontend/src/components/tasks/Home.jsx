import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useUser } from "../context/UserContext";
import { isInstructorRole, isStaffRole } from "../utils/roles";
import { postCommand } from "../utils/postCommand";
import { errorMessage } from "../utils/errorMessage";
import { useTaskProgress } from "../utils/useTaskProgress";
import { downloadCsv } from "../utils/csv";
import TaskList from "./TaskList";
import MyTasks from "./MyTasks";
import StudentProgress from "./StudentProgress";

const NO_TASKS = [];
const NO_SOURCES = {};
const NO_SOURCE_RULES = {};
const NO_LAST_UPLOADS = {};
const NO_ENABLED_TOOLS = {};
const ALL_SOURCES_CREATABLE = null;

function Home(props) {
  const { user, getCourse, getCourseSettings, setCheckIn } = useUser();
  const course = getCourse();
  const courseId = course.course_id;
  const settings = getCourseSettings();
  const isStaff = isStaffRole(course.role);
  const isInstructor = isInstructorRole(course.role);
  const tasksEnabled = settings?.tasks_enabled === "t";

  const [tasks, setTasks] = useState(NO_TASKS);
  const [sources, setSources] = useState(NO_SOURCES);
  const [sourceRules, setSourceRules] = useState(NO_SOURCE_RULES);
  const [creatableSources, setCreatableSources] = useState(ALL_SOURCES_CREATABLE);
  const [lastUploads, setLastUploads] = useState(NO_LAST_UPLOADS);
  const [enabledTools, setEnabledTools] = useState(NO_ENABLED_TOOLS);
  const [totalPoints, setTotalPoints] = useState(0);
  const [minPoints, setMinPoints] = useState(0);
  const [maxPoints, setMaxPoints] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const requestIdRef = useRef(0);

  const {
    data: progressData,
    loaded: progressLoaded,
    error: progressError,
    refresh: refreshProgress,
    setAdjustment,
  } = useTaskProgress(props.url, courseId, isStaff && tasksEnabled);

  const loadTasks = useCallback(() => {
    const requestId = ++requestIdRef.current;
    const isCurrent = () => requestId === requestIdRef.current;

    setError(false);

    return postCommand(props.url, {
      asciCourseId: courseId,
      command: "getTasks",
      user: user.userid
    })
      .then((data) => {
        if (!isCurrent()) return;
        if (data.success === "true") {
          setTasks(data.tasks || NO_TASKS);
          setSources(data.sources || NO_SOURCES);
          setSourceRules(data.source_rules || NO_SOURCE_RULES);
          setCreatableSources(data.creatable_sources || ALL_SOURCES_CREATABLE);
          setLastUploads(data.last_uploads || NO_LAST_UPLOADS);
          setEnabledTools(data.enabled_tools || NO_ENABLED_TOOLS);
          setTotalPoints(data.total_points ?? 0);
          setMinPoints(data.min_points ?? 0);
          setMaxPoints(data.max_points ?? 0);
        } else {
          console.log(data.error);
          setError(true);
        }
        setLoaded(true);
      })
      .catch((e) => {
        console.log(e);
        if (!isCurrent()) return;
        setError(true);
        setLoaded(true);
      });
  }, [props.url, courseId, user.userid]);

  useEffect(() => {
    setTasks(NO_TASKS);
    setSources(NO_SOURCES);
    setSourceRules(NO_SOURCE_RULES);
    setCreatableSources(ALL_SOURCES_CREATABLE);
    setLastUploads(NO_LAST_UPLOADS);
    setEnabledTools(NO_ENABLED_TOOLS);
    setTotalPoints(0);
    setMinPoints(0);
    setMaxPoints(0);
    setLoaded(false);
    setError(false);
    if (tasksEnabled) loadTasks();
    else requestIdRef.current++;
  }, [tasksEnabled, loadTasks]);

  const retryLoad = () => {
    setLoaded(false);
    loadTasks();
  };

  const saveTask = (task, fields) =>
    postCommand(props.url, {
      asciCourseId: courseId,
      command: task ? "updateTask" : "createTask",
      taskId: task?.id,
      task: fields,
      user: user.userid
    })
      .then((data) => {
        if (data.success !== "true") {
          toast.error(errorMessage(data.error, "Failed to save Task"));
          return false;
        }
        toast.success(task ? `Saved ${data.task.title}` : `Created ${data.task.title}`);
        loadTasks();
        refreshProgress();
        return true;
      })
      .catch((e) => {
        console.log(e);
        toast.error(errorMessage(e, "Failed to save Task"));
        return false;
      });

  const deleteTask = (task) =>
    postCommand(props.url, {
      asciCourseId: courseId,
      command: "deleteTask",
      taskId: task.id,
      user: user.userid
    })
      .then((data) => {
        if (data.success !== "true") {
          toast.error(errorMessage(data.error, `Failed to delete ${task.title}`));
          return;
        }
        toast.success(`Deleted ${task.title}`);
        loadTasks();
        refreshProgress();
      })
      .catch((e) => {
        console.log(e);
        toast.error(errorMessage(e, `Failed to delete ${task.title}`));
      });

  const awardManual = (task, computingIds, awarded, checkIn = false) =>
    postCommand(props.url, {
      asciCourseId: courseId,
      command: "awardManualTask",
      taskId: task.id,
      computingIds,
      awarded,
      checkIn,
      user: user.userid
    })
      .then((data) => {
        if (data.success === "true") refreshProgress();
        return data;
      })
      .catch((e) => {
        console.log(e);
        return { success: "false", error: errorMessage(e, "Failed to reach the server") };
      });

  const openCheckIn = (task) =>
    setCheckIn({ task, courseId, staffUserid: user.userid });

  const saveMinPoints = (value) =>
    postCommand(props.url, {
      asciCourseId: courseId,
      command: "setTaskMinPoints",
      minPoints: value,
      user: user.userid
    })
      .then((data) => {
        if (data.success !== "true") {
          toast.error(errorMessage(data.error, "Failed to save minimum points"));
          return false;
        }
        setMinPoints(data.min_points);
        toast.success("Saved minimum points");
        return true;
      })
      .catch((e) => {
        console.log(e);
        toast.error(errorMessage(e, "Failed to save minimum points"));
        return false;
      });

  const exportCsv = () => {
    const header = [
      "Computing ID", "First Name", "Last Name",
      ...progressData.tasks.map((task) => `${task.title} - Points Earned`),
      "Total Points Earned",
    ];
    const rows = progressData.students.map((student) => [
      student.computing_id,
      student.fname,
      student.lname,
      ...progressData.tasks.map((task) => progressData.progress[student.user_id]?.[task.id]?.points ?? 0),
      progressData.totals[student.user_id] ?? 0,
    ]);

    const today = new Date();
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    downloadCsv(
      `${course.mnemonic} ${course.number} ${course.name} (${course.semester}) - Tasks - ${date}.csv`,
      [header, ...rows]
    );
  };

  const [sidebarOpen, setSidebarOpen] = useState("sidebar-visible");
  const [sidebarCol, setSidebarCol] = useState("col-md-3");
  const [contentCol, setContentCol] = useState("page-container col-md-9");

  const tabs = [];

  if (isStaff) {
    tabs.push({
      key: "tasks",
      label: "Tasks",
      content: (
        <TaskList
          tasks={tasks}
          sources={sources}
          sourceRules={sourceRules}
          creatableSources={creatableSources}
          lastUploads={lastUploads}
          enabledTools={enabledTools}
          loaded={loaded}
          error={error}
          onRetry={retryLoad}
          isInstructor={isInstructor}
          onSave={saveTask}
          onDelete={deleteTask}
          onExport={exportCsv}
          exportReady={progressLoaded && !progressError && progressData != null}
          minPoints={minPoints}
          maxPoints={maxPoints}
          onSaveMinPoints={saveMinPoints}
          progressData={progressData}
          progressLoaded={progressLoaded}
          progressError={progressError}
          onAward={awardManual}
          onOpenCheckIn={openCheckIn}
        />
      ),
    });
    tabs.push({
      key: "student-progress",
      label: "Student Progress",
      content: (
        <StudentProgress
          progressData={progressData}
          loaded={progressLoaded}
          error={progressError}
          onRetry={refreshProgress}
          onAdjust={setAdjustment}
        />
      ),
    });
  } else {
    tabs.push({
      key: "my-tasks",
      label: "My Tasks",
      content: (
        <MyTasks
          tasks={tasks}
          sources={sources}
          lastUploads={lastUploads}
          enabledTools={enabledTools}
          totalPoints={totalPoints}
          minPoints={minPoints}
          maxPoints={maxPoints}
          loaded={loaded}
          error={error}
          onRetry={retryLoad}
        />
      ),
    });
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
