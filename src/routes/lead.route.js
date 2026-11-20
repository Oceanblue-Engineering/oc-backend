import express from "express";
import {
  createLead,
  getLeads,
  getLeadById,
  updateLead,
  addLeadLog,
  deleteLead,
} from "../controllers/lead.controller.js";
import { protect, permissionGranted } from "../controllers/administrationPolicy.controller.js";

const router = express.Router();

router.post("/leads", protect, permissionGranted("owner", "admin", "manager"), createLead);
router.get("/leads", protect, permissionGranted("owner", "admin", "manager"), getLeads);
router.get("/leads/:id", protect, permissionGranted("owner", "admin", "manager"), getLeadById);
router.patch("/leads/:id", protect, permissionGranted("owner", "admin", "manager"), updateLead);
router.post("/leads/:id/log", protect, permissionGranted("owner", "admin", "manager"), addLeadLog);
router.delete("/leads/:id", protect, permissionGranted("owner", "admin", "manager"), deleteLead);

export default router;
