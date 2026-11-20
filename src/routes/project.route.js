import express from "express";
import {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
} from "../controllers/project.controller.js";
import { protect, permissionGranted } from "../controllers/administrationPolicy.controller.js";

const router = express.Router();

router.post("/projects", protect, permissionGranted("owner", "admin", "manager"), createProject);
router.get("/projects", protect, permissionGranted("owner", "admin", "manager"), getProjects);
router.get("/projects/:id", protect, permissionGranted("owner", "admin", "manager"), getProjectById);
router.patch("/projects/:id", protect, permissionGranted("owner", "admin", "manager"), updateProject);
router.delete("/projects/:id", protect, permissionGranted("owner", "admin", "manager"), deleteProject);

export default router;
