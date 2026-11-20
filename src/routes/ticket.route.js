import { Router } from "express";
import {
  getTickets,
  createTicket,
  getTicketById,
  assignTicket,
  updateTicketStatus,
  addTicketComment,
  deleteTicket,
} from "../controllers/ticket.controller.js";
import { protect, permissionGranted } from "../controllers/administrationPolicy.controller.js";

const router = Router();

router.get("/tickets", protect, permissionGranted("owner", "admin", "manager"), getTickets);
router.post("/tickets", protect, permissionGranted("owner", "admin", "manager"), createTicket);
router.get("/tickets/:id", protect, permissionGranted("owner", "admin", "manager"), getTicketById);
router.patch("/tickets/:id/assign", protect, permissionGranted("owner", "admin", "manager"), assignTicket);
router.patch("/tickets/:id/status", protect, permissionGranted("owner", "admin", "manager"), updateTicketStatus);
router.post("/tickets/:id/comments", protect, permissionGranted("owner", "admin", "manager"), addTicketComment);
router.delete("/tickets/:id", protect, permissionGranted("owner", "admin", "manager"), deleteTicket);

export default router;