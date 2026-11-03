import { useState, useCallback, useEffect, useRef } from "react";
import { postCommand } from "./postCommand";
import { useUser } from "../context/UserContext";

export function useTaskProgress(url, courseId, enabled) {
    const [data, setData] = useState(null);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState(false);
    const { user } = useUser();
    const requestIdRef = useRef(0);

    const refresh = useCallback(() => {
        if (!courseId) return Promise.resolve(null);

        const requestId = ++requestIdRef.current;
        const isCurrent = () => requestId === requestIdRef.current;

        return postCommand(url, {
            asciCourseId: courseId,
            command: "getTaskProgress",
            user: user.userid
        })
            .then((response) => {
                if (!isCurrent()) return null;
                if (response.success === "true") {
                    setData(response);
                    setError(false);
                    setLoaded(true);
                    return response;
                }
                setError(true);
                setLoaded(true);
                return null;
            })
            .catch((e) => {
                console.log(e);
                if (!isCurrent()) return null;
                setError(true);
                setLoaded(true);
                return null;
            });
    }, [url, courseId, user.userid]);

    const setAdjustment = useCallback(
        (taskId, studentId, adjustment) =>
            postCommand(url, {
                asciCourseId: courseId,
                taskId,
                studentId,
                adjustment,
                command: "setTaskAdjustment",
                user: user.userid
            }).then((response) => {
                if (response.success === "true") {
                    setData((prev) => {
                        if (!prev?.progress?.[studentId]) return prev;

                        const oldPoints = prev.progress[studentId][taskId]?.points ?? 0;
                        return {
                            ...prev,
                            progress: {
                                ...prev.progress,
                                [studentId]: { ...prev.progress[studentId], [taskId]: response.cell }
                            },
                            totals: {
                                ...prev.totals,
                                [studentId]: (prev.totals[studentId] ?? 0) - oldPoints + response.cell.points
                            }
                        };
                    });
                }
                return response;
            }),
        [url, courseId, user.userid]
    );

    useEffect(() => {
        setData(null);
        setError(false);
        setLoaded(false);
        if (enabled) refresh();
        else requestIdRef.current++;
    }, [enabled, refresh]);

    return { data, loaded, error, refresh, setAdjustment };
}
