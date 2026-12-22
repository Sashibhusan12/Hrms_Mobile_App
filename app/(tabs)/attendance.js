import React from "react";
import AttendanceScreen from "../../src/screens/employee/attendance/AttendanceScreen";

/** Attendance tab (Employee and Manager). Register with headerShown: false: the screen has its own green header. */
export default function AttendanceTab() {
  return <AttendanceScreen inTab />;
}
