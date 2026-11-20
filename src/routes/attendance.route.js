import express from "express";
import {
  getAttendance,
  saveBulkAttendance,
  getAttendanceSummary,
  deleteAttendanceRecord,
} from "../controllers/attendance.controller.js";
import { protect, permissionGranted } from "../controllers/administrationPolicy.controller.js";

const router = express.Router();

// Attendance management operations (owners, admins and managers)
router.get(
  "/projects/:projectId/attendance",
  protect,
  permissionGranted("owner", "admin", "manager"),
  getAttendance
);

router.post(
  "/projects/:projectId/attendance/bulk",
  protect,
  permissionGranted("owner", "admin", "manager"),
  saveBulkAttendance
);

router.get(
  "/projects/:projectId/attendance/summary",
  protect,
  permissionGranted("owner", "admin", "manager"),
  getAttendanceSummary
);

router.delete(
  "/projects/:projectId/attendance/:attendanceId",
  protect,
  permissionGranted("owner", "admin", "manager"),
  deleteAttendanceRecord
);

export default router;
