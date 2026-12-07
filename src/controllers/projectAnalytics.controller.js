import mongoose from "mongoose";
import Project from "../models/project.model.js";
import Expense from "../models/expense.model.js";
import Attendance from "../models/attendance.model.js";
import Worker from "../models/worker.model.js";
import Invoice from "../models/invoice.model.js";
import asyncErrorHandler from "../utils/asyncErrorHandler.js";
import CustomError from "../utils/customError.js";
import { createDateFilter } from "../utils/dateFilter.utils.js";
import moment from "moment-timezone";

// GET /api/v1/projects/:id/expenses - ပရောဂျက်တစ်ခုချင်းစီ၏ ကုန်ကျစရိတ်များ
export const getProjectExpenses = asyncErrorHandler(async (req, res, next) => {
  const { id } = req.params;
  const { startDate, endDate, groupBy } = req.query;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new CustomError(400, "Invalid project ID format"));
  }

  // Check if project exists and is not deleted
  const project = await Project.findOne({ _id: id, isDeleted: false });
  if (!project) {
    return next(new CustomError(404, "Project not found"));
  }

  // Build expense filter
  const filter = {
    projectId: id,
    softDeleted: false,
  };

  // Add date range filter if provided
  if (startDate || endDate) {
    try {
      const dateFilter = createDateFilter(req.query, "date", false);
      Object.assign(filter, dateFilter);
    } catch (error) {
      if (error instanceof CustomError) return next(error);
      return next(new CustomError(400, error.message || "Invalid date filter"));
    }
  }

  // Fetch expenses
  const expenses = await Expense.find(filter)
    .populate({
      path: "adminId",
      select: "name role",
    })
    .populate({
      path: "locationId",
      select: "locationName locationCode",
    })
    .select("-softDeleted -deletedAt")
    .sort({ date: -1 });

  // Calculate summary
  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);

  // Group by category
  const byCategory = expenses.reduce((acc, exp) => {
    const category = exp.category || "other";
    acc[category] = (acc[category] || 0) + exp.amount;
    return acc;
  }, {});

  // Group by month if requested
  let monthlyTotals = [];
  if (groupBy === "month" || !groupBy) {
    const monthlyData = expenses.reduce((acc, exp) => {
      if (!exp.date) return acc;

      const dateObj = new Date(exp.date);
      const month = !isNaN(dateObj.getTime())
        ? dateObj.toISOString().substring(0, 7)
        : "";
      if (month) {
        acc[month] = (acc[month] || 0) + exp.amount;
      }
      return acc;
    }, {});

    monthlyTotals = Object.entries(monthlyData)
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => b.month.localeCompare(a.month));
  }

  res.status(200).json({
    success: true,
    message: "Project expenses fetched successfully",
    data: {
      expenses,
      summary: {
        totalExpenses,
        byCategory,
        monthlyTotals,
        expenseCount: expenses.length,
      },
    },
  });
});

// GET /api/v1/projects/:id/payroll-summary - ပရောဂျက်အလိုက် လုပ်ခအကျဉ်းချုပ်
export const getProjectPayrollSummary = asyncErrorHandler(async (req, res, next) => {
  const { id } = req.params;
  const { month } = req.query;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new CustomError(400, "Invalid project ID format"));
  }

  // Check if project exists
  const project = await Project.findOne({ _id: id, isDeleted: false })
    .populate("workers", "name position dailyRate");

  if (!project) {
    return next(new CustomError(404, "Project not found"));
  }

  // Build attendance filter
  const filter = {
    projectId: id,
  };

  // Add month filter if provided
  if (month) {
    const start = moment.tz(month, "YYYY-MM", "Asia/Yangon").startOf("month");
    const end = moment.tz(month, "YYYY-MM", "Asia/Yangon").endOf("month");

    filter.date = {
      $gte: start.toDate(),
      $lte: end.toDate(),
    };
  }

  // Fetch attendance records
  const attendanceRecords = await Attendance.find(filter)
    .populate("userId", "name position dailyRate role")
    .select("userId status shift overtimeWage dailyWageEarned date");

  // Group by worker and calculate payroll
  const workerMap = {};
  let totalHoursWorked = 0;
  let totalPayroll = 0;

  attendanceRecords.forEach((record) => {
    if (!record.userId) return;

    const workerId = record.userId._id ? record.userId._id.toString() : record.userId.toString();
    if (!workerMap[workerId]) {
      workerMap[workerId] = {
        _id: workerId,
        name: record.userId.name || "Unknown Worker",
        position: record.userId.position || "General",
        dailyRate: record.userId.dailyRate || 0,
        hoursWorked: 0,
        totalWage: 0,
        attendanceCount: 0,
      };
    }

    const worker = workerMap[workerId];

    // Calculate hours worked based on status
    let hours = 8;
    if (record.status === "half_day") {
      hours = 4;
    } else if (record.status === "absent" || record.status === "overtime_only") {
      hours = 0;
    }

    const wage = typeof record.dailyWageEarned === "number"
      ? record.dailyWageEarned
      : (hours * ((record.userId.dailyRate || 0) / 8) + (record.overtimeWage || 0));

    worker.hoursWorked += hours;
    worker.totalWage += wage;
    if (record.status === "present" || record.status === "half_day") {
      worker.attendanceCount += 1;
    }

    totalHoursWorked += hours;
    totalPayroll += wage;
  });

  const workers = Object.values(workerMap);

  // Group by position
  const byPosition = workers.reduce((acc, worker) => {
    const position = worker.position || "General";
    acc[position] = (acc[position] || 0) + worker.totalWage;
    return acc;
  }, {});

  // Calculate average daily rate
  const avgDailyRate = workers.length > 0
    ? workers.reduce((sum, worker) => sum + worker.dailyRate, 0) / workers.length
    : 0;

  res.status(200).json({
    success: true,
    message: "Payroll summary fetched successfully",
    data: {
      workers,
      summary: {
        totalWorkers: workers.length,
        totalHoursWorked,
        totalPayroll,
        totalPayrollCost: totalPayroll,
        avgDailyRate,
        byPosition,
        attendanceRecordCount: attendanceRecords.length,
      },
    },
  });
});

// GET /api/v1/projects/:id/financial-summary - ပရောဂျက်၏ ဘဏ္ဍာရေးအကျဉ်းချုပ်
export const getProjectFinancialSummary = asyncErrorHandler(async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new CustomError(400, "Invalid project ID format"));
  }

  // Fetch project with populated workers
  const project = await Project.findOne({ _id: id, isDeleted: false })
    .populate("workers", "name position dailyRate");

  if (!project) {
    return next(new CustomError(404, "Project not found"));
  }

  // Get total expenses
  const expenseFilter = {
    projectId: id,
    softDeleted: false,
  };

  const expenses = await Expense.find(expenseFilter);
  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);

  // Get payroll summary (reuse logic from payroll endpoint)
  const attendanceFilter = {
    projectId: id,
  };

  const attendanceRecords = await Attendance.find(attendanceFilter)
    .populate("userId", "dailyRate");

  let totalPayroll = 0;
  attendanceRecords.forEach((record) => {
    if (!record.userId) return;

    let hours = 8;
    if (record.status === "half_day") {
      hours = 4;
    } else if (record.status === "absent" || record.status === "overtime_only") {
      hours = 0;
    }

    const wage = typeof record.dailyWageEarned === "number"
      ? record.dailyWageEarned
      : (hours * ((record.userId.dailyRate || 0) / 8) + (record.overtimeWage || 0));

    totalPayroll += wage;
  });

  // Calculate timeline
  const timeline = { daysElapsed: 0, daysRemaining: 0, percentComplete: 0 };

  if (project.startDate && project.endDate) {
    const now = new Date();
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);

    const totalDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
    const elapsedDays = Math.max(0, Math.ceil((now - start) / (1000 * 60 * 60 * 24)));
    const remainingDays = Math.max(0, totalDays - elapsedDays);

    timeline.daysElapsed = Math.min(elapsedDays, totalDays);
    timeline.daysRemaining = remainingDays;
    timeline.percentComplete = totalDays > 0
      ? Math.min(100, Math.round((elapsedDays / totalDays) * 100))
      : 0;
  }

  // Calculate financial metrics
  const totalCost = totalExpenses + totalPayroll;

  // Method (A): Get billable invoices & receipts linked to this project
  // Exclude quotations, drafts, and cancelled records from billed revenue.
  const [projectInvoices, projectQuotations] = await Promise.all([
    Invoice.find({
      projectId: id,
      softDeleted: false,
      documentType: { $ne: "quotation" },
      status: { $nin: ["cancelled", "draft"] },
    }),
    Invoice.find({
      projectId: id,
      softDeleted: false,
      documentType: "quotation",
      status: { $ne: "cancelled" },
    }),
  ]);

  const totalInvoiced = projectInvoices.reduce(
    (sum, inv) => sum + (Number(inv.totalAmount) || 0),
    0
  );
  const totalPaid = projectInvoices
    .filter((inv) => inv.status === "paid")
    .reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);
  const quotedAmount = projectQuotations.reduce(
    (sum, q) => sum + (Number(q.totalAmount) || 0),
    0
  );

  // If project has issued/paid invoices or receipts, use total invoiced value as revenue.
  // If no billable invoices exist yet, fallback to 25% markup estimation (totalCost * 1.25).
  const hasInvoices = projectInvoices.length > 0 && totalInvoiced > 0;
  const estimatedRevenue = hasInvoices
    ? totalInvoiced
    : Math.round(totalCost * 1.25);

  const netProfit = estimatedRevenue - totalCost;
  const estimatedProfit = netProfit;
  const profitMargin = estimatedRevenue > 0
    ? Math.round((netProfit / estimatedRevenue) * 100)
    : (totalCost > 0 ? Math.round((netProfit / totalCost) * 100) : 0);

  res.status(200).json({
    success: true,
    message: "Financial summary fetched successfully",
    data: {
      project: {
        _id: project._id,
        siteName: project.siteName,
        description: project.description,
        customer: project.customer,
        startDate: project.startDate,
        endDate: project.endDate,
        status: project.status,
        workers: project.workers,
      },
      financials: {
        totalExpenses,
        totalPayroll,
        totalCost,
        estimatedRevenue,
        revenue: estimatedRevenue,
        netProfit,
        estimatedProfit: netProfit,
        profitMargin,
        totalInvoiced,
        totalPaid,
        hasInvoices,
        invoiceCount: projectInvoices.length,
        quotationCount: projectQuotations.length,
        quotedAmount,
        expenseCount: expenses.length,
        attendanceCount: attendanceRecords.length,
      },
      timeline,
    },
  });
});