import React, { useEffect, useRef, useState } from "react";
import { useUser } from "../context/UserContext";
import { postCommand } from "../utils/postCommand";
import { errorMessage } from "../utils/errorMessage";
import { useCanvasLmsCourse } from "../utils/useCanvasLmsCourse";
import { useExternalTools } from "../utils/useExternalTools";
import { useTaskProgress } from "../utils/useTaskProgress";
import { isStaffRole, isInstructorRole } from "../utils/roles";
import StaffAnalytics from "./StaffAnalytics";
import StudentSearch from "./StudentSearch";
import StudentInfo from "./StudentInfo";
import SubmissionStats from "./SubmissionStats";
import OfficeHoursStats from "./OfficeHoursStats";
import PiazzaStats from "./PiazzaStats";
import StatComparison from "./StatComparison";
import TaskStats from "./TaskStats";

function Home(props) {
  const { user, getCourse, getCourseSettings } = useUser();
  const course = getCourse();
  const courseId = course.course_id;
  const isStaff = isStaffRole(course.role);
  const isInstructor = isInstructorRole(course.role);
  const tasksEnabled = getCourseSettings()?.tasks_enabled === "t";

  const [students, setStudents] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [piazzaStats, setPiazzaStats] = useState([]);
  const [piazzaStream, setPiazzaStream] = useState([]);
  const [selected, setSelected] = useState(null);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [assignmentsLoaded, setAssignmentsLoaded] = useState(false);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [piazzaLoaded, setPiazzaLoaded] = useState(false);
  const [officeHoursError, setOfficeHoursError] = useState(null);
  const [piazzaError, setPiazzaError] = useState(null);
  const studentsRequestRef = useRef(0);
  const assignmentsRequestRef = useRef(0);
  const sessionsRequestRef = useRef(0);
  const piazzaRequestRef = useRef(0);

  const [activeTab, setActiveTab] = useState(isInstructor ? "staff" : "students");

  const [sidebarOpen, setSidebarOpen] = useState("sidebar-visible");
  const [sidebarCol, setSidebarCol] = useState("col-md-3");
  const [contentCol, setContentCol] = useState("page-container col-md-9");

  const {
    course: canvasLmsCourse,
    loaded: canvasLmsCourseLoaded,
  } = useCanvasLmsCourse(props.url, courseId, isStaff);

  const {
    tools: externalTools,
    lastUploads,
    loaded: externalToolsLoaded,
  } = useExternalTools(props.url, courseId, isStaff);
  const canvasEnabled = externalTools.canvas === true;
  const gradescopeEnabled = externalTools.gradescope === true;
  const piazzaEnabled = externalTools.piazza === true;

  const {
    data: taskProgress,
    loaded: taskProgressLoaded,
    error: taskProgressError,
  } = useTaskProgress(props.url, courseId, isStaff && tasksEnabled);

  useEffect(() => {
    if (!isStaff || !courseId) return;

    const requestId = ++studentsRequestRef.current;
    const isCurrent = () => requestId === studentsRequestRef.current;

    postCommand(props.url, {
      asciCourseId: courseId,
      command: "getCanvasSubmissions",
      user: user.userid
    })
      .then((data) => {
        if (!isCurrent()) return;
        setStudentsLoaded(true);

        if (data.success === "true") {
          setStudents(data.students || []);
          setSubmissions(data.submissions || []);
        } else {
          console.log(data.error);
          setError(errorMessage(data.error, "Failed to load student submissions"));
        }
      })
      .catch((e) => {
        console.log(e);
        if (!isCurrent()) return;
        setStudentsLoaded(true);
        setError("Failed to load student submissions");
      });
  }, [props.url, courseId, isStaff]);

  useEffect(() => {
    if (!isStaff || !courseId || !canvasLmsCourseLoaded) return;

    const requestId = ++assignmentsRequestRef.current;
    const isCurrent = () => requestId === assignmentsRequestRef.current;

    if (canvasLmsCourse === null) {
      setAssignments([]);
      setAssignmentsLoaded(true);
      return;
    }

    postCommand(props.url, {
      asciCourseId: courseId,
      command: "getCanvasAssignments",
      user: user.userid
    })
      .then((data) => {
        if (!isCurrent()) return;
        setAssignmentsLoaded(true);

        if (data.success === "true") setAssignments(data.assignments || []);
        else {
          console.log(data.error);
          setError(errorMessage(data.error, "Failed to load Canvas LMS assignments"));
        }
      })
      .catch((e) => {
        console.log(e);
        if (!isCurrent()) return;
        setAssignmentsLoaded(true);
        setError("Failed to load Canvas LMS assignments");
      });
  }, [props.url, courseId, isStaff, canvasLmsCourse, canvasLmsCourseLoaded]);

  useEffect(() => {
    if (!isStaff || !courseId) return;

    const requestId = ++sessionsRequestRef.current;
    const isCurrent = () => requestId === sessionsRequestRef.current;

    postCommand(props.url, {
      asciCourseId: courseId,
      command: "getOfficeHoursSessions",
      user: user.userid
    })
      .then((data) => {
        if (!isCurrent()) return;
        setSessionsLoaded(true);

        if (data.success === "true") setSessions(data.sessions || []);
        else {
          console.log(data.error);
          setOfficeHoursError(
            errorMessage(data.error, "Failed to load office hour sessions")
          );
        }
      })
      .catch((e) => {
        console.log(e);
        if (!isCurrent()) return;
        setSessionsLoaded(true);
        setOfficeHoursError("Failed to load office hour sessions");
      });
  }, [props.url, courseId, isStaff]);

  useEffect(() => {
    if (!isStaff || !courseId || !externalToolsLoaded) return;

    const requestId = ++piazzaRequestRef.current;
    const isCurrent = () => requestId === piazzaRequestRef.current;

    if (!piazzaEnabled) {
      setPiazzaStats([]);
      setPiazzaStream([]);
      setPiazzaError(null);
      setPiazzaLoaded(true);
      return;
    }

    postCommand(props.url, {
      asciCourseId: courseId,
      command: "getPiazzaAnalytics",
      user: user.userid
    })
      .then((data) => {
        if (!isCurrent()) return;
        setPiazzaLoaded(true);

        if (data.success === "true") {
          setPiazzaStats(data.stats || []);
          setPiazzaStream(data.stream || []);
        } else {
          console.log(data.error);
          setPiazzaError(errorMessage(data.error, "Failed to load Piazza statistics"));
        }
      })
      .catch((e) => {
        console.log(e);
        if (!isCurrent()) return;
        setPiazzaLoaded(true);
        setPiazzaError("Failed to load Piazza statistics");
      });
  }, [props.url, courseId, isStaff, externalToolsLoaded, piazzaEnabled]);

  const lastSyncedAt = assignments.length > 0 ? assignments[0].last_synced_at : null;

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

  const studentsBody = () => {
    return (
      <>
        <StudentSearch
          students={students}
          selected={selected}
          loaded={studentsLoaded}
          onSelect={setSelected}
        />

        {selected !== null && (
          <>
            <StudentInfo student={selected} />

            {canvasEnabled && (
              <SubmissionStats
                student={selected}
                assignments={assignments}
                submissions={submissions}
                canvasLmsCourse={canvasLmsCourse}
                lastSyncedAt={lastSyncedAt}
                gradescopeEnabled={gradescopeEnabled}
                gradescopeLastUploadedAt={lastUploads.gradescope}
                loaded={assignmentsLoaded && studentsLoaded}
                error={error}
              />
            )}

            <OfficeHoursStats
              student={selected}
              sessions={sessions}
              loaded={sessionsLoaded}
              error={officeHoursError}
            />

            {piazzaEnabled && (
              <PiazzaStats
                student={selected}
                stats={piazzaStats}
                stream={piazzaStream}
                lastUploadedAt={lastUploads.piazza}
                loaded={piazzaLoaded}
                error={piazzaError}
              />
            )}

            {tasksEnabled && (
              <TaskStats
                student={selected}
                data={taskProgress}
                loaded={taskProgressLoaded}
                error={taskProgressError}
              />
            )}

            <StatComparison
              student={selected}
              canvasEnabled={canvasEnabled}
              piazzaEnabled={piazzaEnabled}
              sessions={sessions}
              stream={piazzaStream}
              assignments={assignments}
              submissions={submissions}
              loaded={
                studentsLoaded && assignmentsLoaded && sessionsLoaded && piazzaLoaded
              }
            />
          </>
        )}
      </>
    );
  };

  const body = () => {
    if (!isStaff)
      return (
        <div className="card">
          <div className="card-body">
            <h5 className="mb-0">Analytics are available to course staff only.</h5>
          </div>
        </div>
      );

    if (!isInstructor) return studentsBody();

    return (
      <>
        <ul className="nav nav-tabs mb-4" role="tablist">
          <li className="nav-item" role="presentation">
            <button
              type="button"
              className={activeTab === "staff" ? "nav-link active" : "nav-link"}
              role="tab"
              aria-selected={activeTab === "staff"}
              onClick={() => setActiveTab("staff")}
            >
              Staff
            </button>
          </li>
          <li className="nav-item" role="presentation">
            <button
              type="button"
              className={activeTab === "students" ? "nav-link active" : "nav-link"}
              role="tab"
              aria-selected={activeTab === "students"}
              onClick={() => setActiveTab("students")}
            >
              Students
            </button>
          </li>
        </ul>

        {activeTab === "staff" ? (
          <StaffAnalytics courseId={courseId} {...props} />
        ) : (
          studentsBody()
        )}
      </>
    );
  };

  return (
    <>
      <div className="container-fluid page-width">
        <div className="row g-0">
          <div className={sidebarCol}>
            <div className="sidebar">
              <div className={sidebarOpen}>
                <h1><i className="bi-person-lines-fill big-icon"></i></h1>
                <h2>Analytics</h2>
                <p>
                  See how your course has been going, from how engaged the TAs have
                  been with office hours to how an individual student is doing, from
                  the work they have handed in to the grades they have earned.
                </p>
              </div>
              <button type="button" className="sidebar-button" onClick={handleCollapse}><i className="bi-arrows-collapse-vertical"></i></button>
            </div>
          </div>

          <div className={contentCol}>
            <h3 className="mb-3">Course: {course.mnemonic} {course.number} - {course.name} ({course.semester})</h3>

            {body()}
          </div>
        </div>
      </div>
    </>
  );
}

export default Home;
