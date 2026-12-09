const $ = id => document.getElementById(id);

const localDate = d => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const prettyDate = s => {
  if (!s) return "No date";
  return new Date(s + "T12:00:00").toLocaleDateString(
    undefined, { month: "short", day: "numeric", year: "numeric" }
  );
};

const read = key => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

function readAvailability() {
  try {
    const saved = JSON.parse(localStorage.getItem("studyos-availability") || "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([date, hours]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(hours) && hours >= 0 && hours <= 24
    ));
  } catch {
    return {};
  }
}

const availabilityStorageKey = "studyos-availability";
const typicalAvailabilityStorageKey = "studyos-availability-typical-hours";
const savedTypicalAvailability = localStorage.getItem(typicalAvailabilityStorageKey);
let typicalAvailabilityHours = savedTypicalAvailability !== null &&
  savedTypicalAvailability !== "" && Number.isFinite(Number(savedTypicalAvailability)) &&
  Number(savedTypicalAvailability) >= 0 && Number(savedTypicalAvailability) <= 24 &&
  Number(savedTypicalAvailability) * 2 % 1 === 0
    ? Number(savedTypicalAvailability) : "";
let availability = readAvailability();

let assignments = read("studyos-assignments").map(a => ({
  ...a,
  priority: ["high", "normal", "low"].includes(a.priority) ? a.priority : "normal"
}));
let sessions = read("studyos-sessions");
let editingAssignmentId = null;
const checkinStorageKey = "studyos-checkin-date";
const lastCourseStorageKey = "studyos-last-course";
const lastPriorityStorageKey = "studyos-last-priority";
const rememberedCourse = localStorage.getItem(lastCourseStorageKey) || "";
const savedPriority = localStorage.getItem(lastPriorityStorageKey);
const rememberedPriority = ["high", "normal", "low"].includes(savedPriority)
  ? savedPriority
  : "normal";

$("today").textContent = new Date().toLocaleDateString(undefined, {
  weekday: "long", month: "long", day: "numeric", year: "numeric"
});
$("deadline").value = localDate(new Date());
$("sessionDate").value = localDate(new Date());
$("course").value = rememberedCourse;
$("priority").value = rememberedPriority;

function save() {
  localStorage.setItem("studyos-assignments", JSON.stringify(assignments));
  localStorage.setItem("studyos-sessions", JSON.stringify(sessions));
}

function getSortedAssignments() {
  return [...assignments].sort((a, b) => {
    if (a.done !== b.done) return Number(a.done) - Number(b.done);
    if (a.done) return a.date.localeCompare(b.date);
    return compareOpenTasks(a, b);
  });
}

function getStartTask() {
  return getSortedAssignments().find(a => !a.done) || null;
}

function getPlanSignature() {
  const relevant = assignments.map(a => ({
    id: a.id, title: a.title, course: a.course, date: a.date,
    priority: priorityOf(a), remainingMinutes: remainingMinutesOf(a), done: Boolean(a.done)
  })).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return JSON.stringify(relevant);
}

function getCheckinRecord() {
  try {
    const saved = JSON.parse(localStorage.getItem(checkinStorageKey) || "null");
    if (saved && typeof saved === "object" && saved.date) return saved;
  } catch {}
  const legacyDate = localStorage.getItem(checkinStorageKey);
  return legacyDate ? { date: legacyDate, signature: null } : null;
}

function getCheckinState() {
  const todayKey = localDate(new Date());
  const record = getCheckinRecord();
  if (!record || record.date !== todayKey) return "not-reviewed";
  if (!record.signature || record.signature !== getPlanSignature()) return "changed";
  return "reviewed";
}

function renderCheckin() {
  const state = getCheckinState();
  const open = assignments.filter(a => !a.done);
  const overdue = open.filter(a => daysUntil(a.date) < 0).length;
  const dueToday = open.filter(a => daysUntil(a.date) === 0).length;
  const upcoming = open.filter(a => daysUntil(a.date) > 0 && daysUntil(a.date) <= 7).length;
  const highPriority = open.filter(a => priorityOf(a) === "high").length;
  const focus = getStartTask();
  const focusBox = $("checkinFocus");
  focusBox.replaceChildren();

  const statusText = state === "reviewed" ? "Reviewed today" : state === "changed" ? "Plan changed" : "Not reviewed";
  $("checkinStatus").textContent = statusText;
  $("checkinStatus").classList.toggle("is-complete", state === "reviewed");
  $("checkinStatus").classList.toggle("is-changed", state === "changed");
  $("completeCheckin").textContent = state === "changed" ? "Review updated plan" : state === "reviewed" ? "Review again" : "I've reviewed today's plan";
  $("planFocusSession").disabled = !focus;

  focusBox.append(node("span", "TODAY'S PLAN AT A GLANCE", "checkin-label"));
  const summary = node("div", "", "checkin-summary");
  [[open.length, "open"], [overdue, "overdue"], [dueToday, "due today"], [upcoming, "due in 7 days"], [highPriority, "high priority"]].forEach(([count, label]) => {
    const stat = node("div", "", "checkin-stat");
    stat.append(node("strong", String(count)));
    stat.append(node("span", label));
    summary.append(stat);
  });
  focusBox.append(summary);
  focusBox.append(node("p", focus
    ? "Your task order is shown in Start Here. Use this review to check whether the overall plan still fits your day."
    : "You have no open assignments. Your plan is clear for now.", "meta"));

  $("checkinMessage").textContent = state === "changed"
    ? "Your assignments changed since your last review. Review the updated plan before you continue."
    : state === "reviewed"
      ? "You've reviewed the current plan today. Reviewing it does not mark any assignment complete."
      : "Review your workload and deadlines. This check-in is separate from completing assignments.";
}
function node(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function daysUntil(date) {
  const todayKey = localDate(new Date());
  const start = new Date(todayKey + "T00:00:00");
  const due = new Date(date + "T00:00:00");
  return Math.round((due - start) / 86400000);
}

function getAvailabilityDates() {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return localDate(date);
  });
}

function renderAvailabilityDays() {
  const container = $("availabilityDays");
  container.replaceChildren();

  getAvailabilityDates().forEach(date => {
    const labelText = new Date(date + "T12:00:00").toLocaleDateString(
      undefined, { weekday: "short", month: "short", day: "numeric" }
    );
    const row = node("div", "", "availability-day");
    const dayControls = node("div", "", "availability-day-controls");
    const label = node("label", labelText, "availability-date-label");
    const applyLabel = node("label", "Apply", "availability-apply-label");
    const applyCheckbox = document.createElement("input");
    applyCheckbox.type = "checkbox";
    applyCheckbox.checked = !Object.prototype.hasOwnProperty.call(availability, date);
    applyCheckbox.dataset.applyDate = date;
    applyCheckbox.id = "apply-availability-" + date;
    applyLabel.htmlFor = applyCheckbox.id;
    applyLabel.prepend(applyCheckbox);
    dayControls.append(label, applyLabel);
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.max = "24";
    input.step = "0.5";
    input.inputMode = "decimal";
    input.placeholder = "Hours";
    input.value = Object.prototype.hasOwnProperty.call(availability, date)
      ? String(availability[date]) : "";
    input.dataset.date = date;
    input.setAttribute("aria-label", "Available study hours on " + labelText);
    label.htmlFor = "availability-" + date;
    input.id = "availability-" + date;
    row.append(dayControls, input);
    container.append(row);
  });

  $("typicalAvailabilityHours").value = typicalAvailabilityHours === ""
    ? "" : String(typicalAvailabilityHours);
  renderAvailabilitySummary();
}

function renderAvailabilitySummary() {
  const summary = $("workloadSummary");
  if (!summary) return;
  summary.replaceChildren();

  const dates = getAvailabilityDates();
  const enteredDates = dates.filter(date =>
    Object.prototype.hasOwnProperty.call(availability, date)
  );
  const availableHours = enteredDates.reduce((total, date) => total + availability[date], 0);
  const endDate = dates[dates.length - 1];
  const relevantAssignments = assignments.filter(a => !a.done && a.date <= endDate);
  const estimatedAssignments = relevantAssignments.filter(a => remainingMinutesOf(a) !== null);
  const unestimatedCount = relevantAssignments.length - estimatedAssignments.length;
  const workloadHours = estimatedAssignments.reduce(
    (total, a) => total + remainingMinutesOf(a), 0
  ) / 60;

  const metrics = node("div", "", "workload-metrics");
  const workloadMetric = node("div", "", "workload-metric");
  workloadMetric.append(node("span", unestimatedCount > 0 ? "Known estimated workload" : "Estimated workload"));
  workloadMetric.append(node("strong", workloadHours.toFixed(1) + " hrs"));
  const availabilityMetric = node("div", "", "workload-metric");
  availabilityMetric.append(node("span", enteredDates.length === 7 ? "Available study time" : "Availability entered"));
  availabilityMetric.append(node("strong", enteredDates.length === 7
    ? availableHours.toFixed(1) + " hrs"
    : enteredDates.length + " of 7 days"));
  metrics.append(workloadMetric, availabilityMetric);
  summary.append(metrics);

  if (enteredDates.length < 7) {
    summary.append(node("p",
      "Enter availability for all seven days to complete the comparison.",
      "workload-note"
    ));
  }
  if (unestimatedCount > 0) {
    summary.append(node("p",
      unestimatedCount + " unfinished assignment" + (unestimatedCount === 1 ? " is" : "s are") +
      " due in this period without a time estimate. Add estimates for a complete workload total.",
      "workload-note"
    ));
  }
  if (enteredDates.length === 7 && unestimatedCount === 0) {
    const difference = workloadHours - availableHours;
    if (difference > 0) {
      summary.append(node("p",
        "Potential shortfall: " + difference.toFixed(1) + " hours.",
        "workload-result is-shortfall"
      ));
    } else {
      summary.append(node("p",
        "Estimated capacity remaining: " + Math.abs(difference).toFixed(1) + " hours.",
        "workload-result is-capacity"
      ));
    }
  }
  summary.append(node("p",
    "The comparison is an estimate. Update assignment estimates and daily availability when plans change.",
    "meta"
  ));
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day;
}

function priorityOf(a) {
  return ["high", "normal", "low"].includes(a.priority) ? a.priority : "normal";
}

function remainingMinutesOf(a) {
  const value = Number(a.remainingMinutes);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function urgencyScore(a) {
  const days = daysUntil(a.date);
  if (days < 0) return 125 + Math.min(Math.abs(days), 14);
  if (days === 0) return 115;
  if (days === 1) return 105;
  if (days <= 3) return 90 - (days - 2) * 3;
  if (days <= 7) return 78 - (days - 4) * 2;
  return Math.max(55, 70 - (days - 8) * 0.5);
}

function priorityScore(a) {
  return { high: 12, normal: 6, low: 0 }[priorityOf(a)];
}

function effortScore(a) {
  const minutes = remainingMinutesOf(a);
  if (minutes === null) return 0;
  if (minutes <= 15) return 4;
  if (minutes <= 30) return 3;
  if (minutes <= 60) return 1;
  if (minutes <= 120) return 0;
  return -1;
}

function recommendationScore(a) {
  return urgencyScore(a) + priorityScore(a) + effortScore(a);
}

function compareOpenTasks(a, b) {
  return recommendationScore(b) - recommendationScore(a) ||
    daysUntil(a.date) - daysUntil(b.date) ||
    ({ high: 0, normal: 1, low: 2 }[priorityOf(a)] -
    { high: 0, normal: 1, low: 2 }[priorityOf(b)]) ||
    (remainingMinutesOf(a) ?? Infinity) - (remainingMinutesOf(b) ?? Infinity) ||
    a.title.localeCompare(b.title);
}

function getPriorityReason(a) {
  const d = daysUntil(a.date);
  const deadlineText = d < 0 ? "Overdue"
    : d === 0 ? "Due today"
    : d === 1 ? "Due tomorrow"
    : d <= 7 ? `Due in ${d} days`
    : `Due ${prettyDate(a.date)}`;
  const priorityText = priorityOf(a) === "high" ? "High priority"
    : priorityOf(a) === "low" ? "Low priority" : "";
  const minutes = remainingMinutesOf(a);
  const effortText = minutes === null ? "Time estimate not set"
    : minutes >= 180 ? "About 3+ hours left"
    : minutes >= 60 ? `About ${minutes / 60} hour${minutes === 60 ? "" : "s"} left`
    : `About ${minutes} minutes left`;
  return [deadlineText, priorityText, effortText].filter(Boolean).join(" · ");
}

function openEditDialog(a) {
  editingAssignmentId = a.id;
  $("editTask").value = a.title || "";
  $("editCourse").value = a.course || "";
  $("editDeadline").value = a.date || "";
  $("editPriority").value = priorityOf(a);
  $("editRemainingTime").value = remainingMinutesOf(a) === null ? "" : String(remainingMinutesOf(a));
  $("editError").textContent = "";
  $("editDialog").showModal();
  $("editTask").focus();
}

function closeEditDialog() {
  $("editDialog").close();
  editingAssignmentId = null;
  $("editError").textContent = "";
}

let estimatingAssignmentId = null;
let saveNoticeTimer = null;
const estimatePresets = [15, 30, 45, 60, 90, 120, 180];

function showSaveNotice(message) {
  const notice = $("saveNotice");
  if (!notice) return;
  notice.textContent = message;
  notice.hidden = false;
  notice.classList.add("is-visible");
  if (saveNoticeTimer) clearTimeout(saveNoticeTimer);
  saveNoticeTimer = setTimeout(() => {
    notice.classList.remove("is-visible");
    notice.hidden = true;
    saveNoticeTimer = null;
  }, 3500);
}

function openEstimateDialog(a) {
  estimatingAssignmentId = a.id;
  $("estimateAssignmentName").textContent = a.title;
  const minutes = remainingMinutesOf(a);
  $("quickEstimate").value = minutes === null
    ? ""
    : estimatePresets.includes(minutes) ? String(minutes) : "custom";
  $("customEstimate").value = minutes !== null && !estimatePresets.includes(minutes)
    ? String(minutes) : "";
  $("customEstimateWrap").hidden = $("quickEstimate").value !== "custom";
  $("estimateError").textContent = "";
  $("estimateDialog").showModal();
  if ($( "quickEstimate" ).value === "custom") $("customEstimate").focus();
  else $("quickEstimate").focus();
}

function closeEstimateDialog() {
  $("estimateDialog").close();
  estimatingAssignmentId = null;
  $("estimateError").textContent = "";
}

$("quickEstimate").addEventListener("change", () => {
  const isCustom = $("quickEstimate").value === "custom";
  $("customEstimateWrap").hidden = !isCustom;
  if (isCustom) $("customEstimate").focus();
});

$("closeEstimate").addEventListener("click", closeEstimateDialog);
$("cancelEstimate").addEventListener("click", closeEstimateDialog);
$("estimateDialog").addEventListener("click", event => {
  if (event.target === $("estimateDialog")) closeEstimateDialog();
});

$("estimateForm").addEventListener("submit", event => {
  event.preventDefault();
  const selected = $("quickEstimate").value;
  let remainingMinutes = selected === "" ? null
    : selected === "custom" ? Number($("customEstimate").value)
    : Number(selected);

  if (selected === "custom" &&
      (!Number.isInteger(remainingMinutes) || remainingMinutes < 1 || remainingMinutes > 1440)) {
    $("estimateError").textContent = "Enter a whole number from 1 to 1,440 minutes.";
    $("customEstimate").focus();
    return;
  }

  const assignment = assignments.find(a => a.id === estimatingAssignmentId);
  if (!assignment) {
    closeEstimateDialog();
    return;
  }

  assignment.remainingMinutes = remainingMinutes;
  save();
  const savedAssignmentTitle = assignment.title;
  closeEstimateDialog();
  render();
  showSaveNotice(`Estimate saved for ${savedAssignmentTitle}.`);
});

$("closeEdit").addEventListener("click", closeEditDialog);
$("cancelEdit").addEventListener("click", closeEditDialog);

$("editDialog").addEventListener("click", event => {
  if (event.target === $("editDialog")) closeEditDialog();
});

$("editForm").addEventListener("submit", event => {
  event.preventDefault();
  const title = $("editTask").value.trim();
  const course = $("editCourse").value.trim();
  const date = $("editDeadline").value;
  const priority = $("editPriority").value;
  const estimateInput = $("editRemainingTime").value.trim();
  const remainingMinutes = estimateInput === "" ? null : Number(estimateInput);

  if (estimateInput !== "" &&
      (!Number.isInteger(remainingMinutes) || remainingMinutes < 1 || remainingMinutes > 1440)) {
    $("editError").textContent = "Enter a whole number from 1 to 1,440 minutes, or leave it blank.";
    $("editRemainingTime").focus();
    return;
  }

  if (!title || !course) {
    $("editError").textContent = "Assignment name and course cannot be blank.";
    return;
  }
  if (!isValidDateString(date)) {
    $("editError").textContent = "Please choose a valid due date.";
    return;
  }

  const assignment = assignments.find(a => a.id === editingAssignmentId);
  if (!assignment) {
    closeEditDialog();
    return;
  }

  Object.assign(assignment, { title, course, date, priority, remainingMinutes });
  save();
  closeEditDialog();
  render();
});


function getStudyRecommendations() {
  const recommendations = [];
  const dates = getAvailabilityDates();
  const endDate = dates[dates.length - 1];
  const openAssignments = assignments.filter(a => !a.done && isValidDateString(a.date));
  const relevantAssignments = openAssignments.filter(a => a.date <= endDate);
  const missingEstimates = relevantAssignments.filter(a => remainingMinutesOf(a) === null);
  const enteredDates = dates.filter(date =>
    Object.prototype.hasOwnProperty.call(availability, date)
  );
  const availabilityComplete = enteredDates.length === 7;
  const estimatesComplete = missingEstimates.length === 0;
  const availableHours = enteredDates.reduce((total, date) => total + availability[date], 0);
  const workloadHours = relevantAssignments.reduce(
    (total, assignment) => total + (remainingMinutesOf(assignment) || 0), 0
  ) / 60;

  if (!openAssignments.length) {
    return [{
      type: "positive",
      title: "You're all caught up",
      message: "There are no unfinished assignments to plan right now.",
      reason: "Add an assignment when new work comes in."
    }];
  }

  if (relevantAssignments.length === 0) {
    recommendations.push({
      type: "positive",
      title: "No assignments due in the next seven days",
      message: "Your current open assignments are outside this planning window.",
      reason: "Keep an eye on their deadlines as they get closer."
    });
  }

  if (missingEstimates.length > 0) {
    const names = missingEstimates.slice(0, 2).map(a => a.title).join(" and ");
    const more = missingEstimates.length > 2 ? " and " + (missingEstimates.length - 2) + " more" : "";
    recommendations.push({
      type: "notice",
      title: "Add missing time estimates",
      message: names + more + " " +
        (missingEstimates.length === 1 ? "needs" : "need") +
        " a remaining-time estimate before StudyOS can compare the full workload with your availability.",
      reason: "An incomplete estimate could make the workload look smaller than it is."
    });
  }

  if (!availabilityComplete) {
    recommendations.push({
      type: "notice",
      title: "Complete your availability",
      message: "You've entered availability for " + enteredDates.length +
        " of the next 7 days. Fill in the remaining days before relying on schedule-specific suggestions.",
      reason: "StudyOS won't assume that a blank day is available."
    });
  }

  const ranked = [...relevantAssignments].sort(compareOpenTasks);
  const largeAssignments = relevantAssignments
    .filter(a => remainingMinutesOf(a) >= 120 && daysUntil(a.date) >= 1 && daysUntil(a.date) <= 7)
    .sort(compareOpenTasks);

  if (largeAssignments.length > 0) {
    const assignment = largeAssignments[0];
    const earlierAvailableDay = dates.find(date =>
      date < assignment.date &&
      Object.prototype.hasOwnProperty.call(availability, date) &&
      availability[date] >= 0.5
    );
    const estimateHours = (remainingMinutesOf(assignment) / 60).toFixed(1);
    recommendations.push({
      type: "focus",
      title: "Give a larger assignment an earlier start",
      message: "Consider starting " + assignment.title + " before its " +
        prettyDate(assignment.date) + " deadline. About " + estimateHours +
        " hours remain, so splitting the work may make it easier to manage.",
      reason: earlierAvailableDay
        ? "You entered at least 30 minutes of availability on " + prettyDate(earlierAvailableDay) + "."
        : "No earlier available day is currently recorded. Review your availability before choosing a session."
    });
  }

  let plannedHoursByDate = {};
  sessions.forEach(session => {
    if (!isValidDateString(session.date) || !dates.includes(session.date)) return;
    const minutes = Number(session.minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    plannedHoursByDate[session.date] = (plannedHoursByDate[session.date] || 0) + minutes / 60;
  });

  if (availabilityComplete) {
    const overloadedDays = dates.filter(date =>
      (plannedHoursByDate[date] || 0) > availability[date] + 0.001
    );
    if (overloadedDays.length > 0) {
      const details = overloadedDays.slice(0, 2).map(date =>
        prettyDate(date) + " (" + (plannedHoursByDate[date] || 0).toFixed(1) +
        " planned / " + availability[date].toFixed(1) + " available hours)"
      ).join("; ");
      recommendations.push({
        type: "warning",
        title: "Review sessions that exceed availability",
        message: details + (overloadedDays.length > 2 ? "; and " + (overloadedDays.length - 2) + " more day(s)" : "") + ".",
        reason: "StudyOS can compare session duration with daily availability, but sessions aren't linked to individual assignments."
      });
    } else {
      const scheduledDates = dates.filter(date => (plannedHoursByDate[date] || 0) > 0);
      const openDays = dates.filter(date =>
        availability[date] >= 0.5 && (plannedHoursByDate[date] || 0) === 0
      );
      const hasThreeConsecutiveSessionDays = dates.some((date, index) => {
        if (index > dates.length - 3) return false;
        return [dates[index], dates[index + 1], dates[index + 2]]
          .every(day => (plannedHoursByDate[day] || 0) > 0);
      });
      if (hasThreeConsecutiveSessionDays && openDays.length > 0) {
        recommendations.push({
          type: "suggestion",
          title: "Consider spreading sessions across the week",
          message: "You have sessions on at least three consecutive days and " +
            prettyDate(openDays[0]) + " has at least 30 minutes of entered availability. " +
            "Consider whether moving part of a session would give you more flexibility.",
          reason: "This is optional; keep your existing schedule if the current arrangement works better."
        });
      }
    }
  }

  if (availabilityComplete && estimatesComplete && relevantAssignments.length > 0) {
    const difference = workloadHours - availableHours;
    if (difference > 0.05) {
      const focus = ranked[0];
      recommendations.push({
        type: "warning",
        title: "Your estimated workload exceeds available time",
        message: "You have about " + difference.toFixed(1) +
          " more hours of estimated work than entered study availability over the next seven days.",
        reason: focus
          ? "Review " + focus.title + " first (" + priorityOf(focus) +
            " priority, due " + prettyDate(focus.date) +
            "). Consider whether lower-priority work or your availability estimate needs revisiting."
          : "Review assignment priorities and whether your availability estimate needs revisiting."
      });
    } else {
      const hasScheduleConflict = dates.some(date =>
        (plannedHoursByDate[date] || 0) > availability[date] + 0.001
      );
      if (!hasScheduleConflict && largeAssignments.length === 0) {
        recommendations.push({
          type: "positive",
          title: "Your current plan appears to fit",
          message: "Your estimated workload does not exceed the availability you've entered.",
          reason: "Keep some capacity unassigned for unexpected work. You don't need to fill every available hour."
        });
      }
    }
  }

  if (recommendations.length === 0) {
    recommendations.push({
      type: "positive",
      title: "Review your next priority",
      message: "Start with " + ranked[0].title + ".",
      reason: getPriorityReason(ranked[0]) + ". This uses the existing Start Here ranking; it does not change that ranking."
    });
  }

  return recommendations;
}

function renderStudyRecommendations() {
  const container = $("studyRecommendations");
  if (!container) return;
  container.replaceChildren();

  getStudyRecommendations().forEach(recommendation => {
    const card = node("article", "", "study-recommendation study-recommendation-" + recommendation.type);
    card.append(node("h3", recommendation.title));
    card.append(node("p", recommendation.message));
    card.append(node("p", recommendation.reason, "study-recommendation-reason"));
    container.append(card);
  });
}

function render() {
  const open = assignments.filter(a => !a.done);
  const due = open.filter(a => a.date <= localDate(new Date()));
  $("openCount").textContent = open.length;
  $("dueCount").textContent = due.length;
  $("doneCount").textContent = assignments.filter(a => a.done).length;

  const list = $("assignments");
  list.replaceChildren();

  const sorted = getSortedAssignments();

  const nextTask = $("nextTask");
  nextTask.replaceChildren();
  const firstOpen = sorted.find(a => !a.done);

  if (firstOpen) {
    nextTask.append(node("strong", "START HERE"));
    nextTask.append(node("div", firstOpen.title));
    const startReason = getPriorityReason(firstOpen);
    if (startReason) nextTask.append(node("div", startReason, "meta"));
    nextTask.append(node("div", "Try a 25-minute session, then reassess what you need next.", "meta"));
    const startEstimateButton = node("button", "Quick edit time estimate", "quick-estimate-button");
    startEstimateButton.type = "button";
    startEstimateButton.addEventListener("click", () => openEstimateDialog(firstOpen));
    nextTask.append(startEstimateButton);
  } else {
    nextTask.append(node("strong", "YOU'RE ALL CAUGHT UP"));
    nextTask.append(node("div", "Add an assignment when you have new work to plan."));
  }

  if (!sorted.length) {
    list.append(node("p", "No assignments yet. Add your first one above.", "empty"));
  }

  sorted.forEach(a => {
    const isStartHere = !a.done && firstOpen && a.id === firstOpen.id;
    const item = node("div", "",
      "item" + (a.done ? " done" : "") + (isStartHere ? " start-here-item" : ""));
    
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = Boolean(a.done);
    check.setAttribute("aria-label", "Mark " + a.title + " complete");
    check.addEventListener("change", () => {
      a.done = check.checked;
      save();
      render();
    });

    const content = node("div", "", "item-content");
    if (isStartHere) content.append(node("span", "START HERE", "start-here-tag"));
    content.append(node("div", a.title, "item-title"));
    content.append(node("div", a.course + " · Due " + prettyDate(a.date), "meta"));
    
    const priority = priorityOf(a);
    content.append(node(
      "span",
      priority.charAt(0).toUpperCase() + priority.slice(1) + " priority",
      "priority priority-" + priority
    ));
    if (!a.done) {
      const reason = getPriorityReason(a);
      if (reason) content.append(node("div", reason, "meta"));
      const estimateButton = node("button", remainingMinutesOf(a) === null ? "Set time estimate" : "Quick edit time", "quick-estimate-button");
      estimateButton.type = "button";
      estimateButton.setAttribute("aria-label", (remainingMinutesOf(a) === null ? "Set" : "Quick edit") + " remaining time estimate for " + a.title);
      estimateButton.addEventListener("click", () => openEstimateDialog(a));
      content.append(estimateButton);
    }

    const actions = node("div", "", "item-actions");

    const edit = node("button", "Edit", "secondary");
    edit.type = "button";
    edit.addEventListener("click", () => openEditDialog(a));

    const remove = node("button", "Delete", "danger");
    remove.type = "button";
    remove.addEventListener("click", () => {
      assignments = assignments.filter(x => x.id !== a.id);
      save();
      render();
    });

    actions.append(edit, remove);
    item.append(check, content, actions);
    list.append(item);
  });

  const sessionList = $("sessions");
  sessionList.replaceChildren();

  const upcoming = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  if (!upcoming.length) {
    sessionList.append(node("p", "No study sessions planned yet.", "empty"));
  }

  upcoming.forEach(s => {
    const box = node("div", "", "session");
    box.append(node("strong", s.title));
    box.append(node("small", prettyDate(s.date) + " · " + s.minutes + " minutes"));

    const remove = node("button", "Remove", "secondary");
    remove.type = "button";
    remove.style.marginTop = "10px";
    remove.addEventListener("click", () => {
      sessions = sessions.filter(x => x.id !== s.id);
      save();
      render();
    });
    box.append(remove);
    sessionList.append(box);
  });

  renderAvailabilitySummary();
  renderStudyRecommendations();
  renderCheckin();
}

$("assignmentForm").addEventListener("submit", e => {
  e.preventDefault();
  const title = $("task").value.trim();
  const course = $("course").value.trim();

  if (!title || !course) {
    alert("Assignment name and course cannot be blank.");
    return;
  }
  if (!isValidDateString($("deadline").value)) {
    alert("Please choose a valid due date.");
    return;
  }

  const priority = $("priority").value;
  const remainingMinutes = $("remainingTime").value === ""
    ? null : Number($("remainingTime").value);
  assignments.push({
    id: crypto.randomUUID(),
    title,
    course,
    date: $("deadline").value,
    priority,
    remainingMinutes,
    done: false
  });
  localStorage.setItem(lastCourseStorageKey, course);
  localStorage.setItem(lastPriorityStorageKey, priority);
  save();
  e.target.reset();
  $("deadline").value = localDate(new Date());
  $("course").value = course;
  $("priority").value = priority;
  $("remainingTime").value = "30";
  render();
  $("task").focus();
});

$("sessionForm").addEventListener("submit", e => {
  e.preventDefault();
  const title = $("sessionTitle").value.trim();
  if (!title) {
    alert("Study session name cannot be blank.");
    return;
  }
  if (!isValidDateString($("sessionDate").value)) {
    alert("Please choose a valid study date.");
    return;
  }

  sessions.push({
    id: crypto.randomUUID(),
    title,
    date: $("sessionDate").value,
    minutes: Number($("minutes").value)
  });
  save();
  e.target.reset();
  $("sessionDate").value = localDate(new Date());
  $("minutes").value = "25";
  render();
});

$("planFocusSession").addEventListener("click", () => {
  const focus = getStartTask();
  if (!focus) return;

  sessions.push({
    id: crypto.randomUUID(),
    title: "Work on: " + focus.title,
    date: localDate(new Date()),
    minutes: 25
  });
  save();
  render();
  $("sessionForm").scrollIntoView({ behavior: "smooth", block: "center" });
});

$("completeCheckin").addEventListener("click", () => {
  localStorage.setItem(checkinStorageKey, JSON.stringify({
    date: localDate(new Date()),
    signature: getPlanSignature()
  }));
  renderCheckin();
});

$("typicalAvailabilityHours").addEventListener("change", () => {
  const input = $("typicalAvailabilityHours");
  if (input.value === "") {
    typicalAvailabilityHours = "";
    localStorage.removeItem(typicalAvailabilityStorageKey);
    return;
  }
  const hours = Number(input.value);
  if (!Number.isFinite(hours) || hours < 0 || hours > 24 || hours * 2 % 1 !== 0) {
    input.setCustomValidity("Enter a value from 0 to 24 in half-hour increments.");
    input.reportValidity();
    input.value = typicalAvailabilityHours === "" ? "" : String(typicalAvailabilityHours);
    input.setCustomValidity("");
    return;
  }
  typicalAvailabilityHours = hours;
  localStorage.setItem(typicalAvailabilityStorageKey, String(hours));
});

$("applyTypicalAvailability").addEventListener("click", () => {
  const input = $("typicalAvailabilityHours");
  const hours = Number(input.value);
  if (input.value === "" || !Number.isFinite(hours) ||
      hours < 0 || hours > 24 || hours * 2 % 1 !== 0) {
    input.setCustomValidity("Enter a value from 0 to 24 in half-hour increments.");
    input.reportValidity();
    input.focus();
    input.setCustomValidity("");
    return;
  }

  const selectedDays = [...$("availabilityDays").querySelectorAll("input[data-apply-date]:checked")];
  if (!selectedDays.length) {
    $("availabilityQuickMessage").textContent = "Select at least one day to update.";
    return;
  }

  typicalAvailabilityHours = hours;
  localStorage.setItem(typicalAvailabilityStorageKey, String(hours));
  selectedDays.forEach(checkbox => {
    availability[checkbox.dataset.applyDate] = hours;
  });
  localStorage.setItem(availabilityStorageKey, JSON.stringify(availability));
  renderAvailabilityDays();
  $("availabilityQuickMessage").textContent =
    "Applied " + hours + " hour" + (hours === 1 ? "" : "s") +
    " to " + selectedDays.length + " selected day" + (selectedDays.length === 1 ? "" : "s") + ".";
  renderAvailabilitySummary();
  renderStudyRecommendations();
});

$("availabilityDays").addEventListener("change", event => {
  const input = event.target;
  if (!input.matches("input[data-date]")) return;

  const date = input.dataset.date;
  if (input.value === "") {
    delete availability[date];
  } else {
    const hours = Number(input.value);
    if (!Number.isFinite(hours) || hours < 0 || hours > 24 || hours * 2 % 1 !== 0) {
      input.setCustomValidity("Enter a value from 0 to 24 in half-hour increments.");
      input.reportValidity();
      input.value = Object.prototype.hasOwnProperty.call(availability, date)
        ? String(availability[date]) : "";
      input.setCustomValidity("");
      return;
    }
    availability[date] = hours;
  }

  localStorage.setItem(availabilityStorageKey, JSON.stringify(availability));
  renderAvailabilitySummary();
  renderStudyRecommendations();
});

renderAvailabilityDays();
render();