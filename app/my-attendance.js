import React from "react";
import AttendanceScreen from "../src/screens/employee/attendance/AttendanceScreen";

/** "My attendance" from the menu (and for roles without the Attendance tab): the same screen as the tab. */
export default function MyAttendance() {
  return <AttendanceScreen />;
}
