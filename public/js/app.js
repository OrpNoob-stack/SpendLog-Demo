"use strict";
const $ = (id) => document.getElementById(id);
const categories = [
  "Food & Drinks",
  "Transportation",
  "Education",
  "Shopping",
  "Bills & Utilities",
  "Health",
  "Entertainment",
  "Other",
];
const money = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const dayFormat = new Intl.DateTimeFormat("en-PH", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat("en-PH", {
  year: "numeric",
  month: "long",
  timeZone: "UTC",
});
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const formatDay = (s) => dayFormat.format(new Date(s + "T00:00:00Z"));
const add = $("add"),
  edit = $("edit"),
  filter = $("filter"),
  dialog = $("edit-dialog");
let selected = null,
  busy = false,
  reportSequence = 0,
  recordSequence = 0;
function message(id, text, kind = "") {
  const e = $(id);
  e.textContent = text;
  e.className = kind;
}
function cell(row, value, cls = "") {
  const td = row.insertCell();
  td.textContent = value;
  td.className = cls;
  return td;
}
async function api(path, method = "GET", body) {
  // Retry only safe reads. A failed write response can have an uncertain outcome.
  const attempts = method === "GET" ? 3 : 1;
  for (let i = 0; i < attempts; i++) {
    let res;
    try {
      res = await fetch("/api/" + path, {
        method,
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
        ...(body
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
    } catch {
      if (i + 1 < attempts) {
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
        continue;
      }
      throw new Error(
        method === "GET"
          ? "Cannot reach the server. Use Refresh to try again."
          : "Connection interrupted. Refresh records before trying again; the change may have been saved.",
      );
    }
    if ([502, 503, 504].includes(res.status) && i + 1 < attempts) {
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      continue;
    }
    if (res.status === 204) return null;
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error(
        method === "GET"
          ? "Unexpected server response."
          : "Unexpected response. Refresh records before trying again.",
      );
    }
    if (!res.ok)
      throw new Error(
        method !== "GET" && res.status >= 500
          ? "Change could not be confirmed. Refresh records before trying again."
          : data.error?.message || "Request failed.",
      );
    return data;
  }
}
function setup(form) {
  for (const c of [""].concat(categories)) {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c || "Select category";
    form.elements.category.append(opt);
  }
  form.elements.date.max = today();
}
setup(add);
setup(edit);
add.elements.date.value = today();
function payload(form) {
  const data = Object.fromEntries(new FormData(form));
  data.description = data.description.trim();
  if (!data.description || data.description.length > 200)
    throw new Error("Enter a description (1–200 characters).");
  if (!categories.includes(data.category))
    throw new Error("Choose a category.");
  if (!data.date || data.date > today())
    throw new Error("Choose a date that is not in the future.");
  if (
    !/^\d+(\.\d{1,2})?$/.test(data.amount) ||
    Number(data.amount) < 0.01 ||
    Number(data.amount) > 999999999.99
  )
    throw new Error(
      "Enter an amount from ₱0.01 to ₱999,999,999.99 with up to two decimals.",
    );
  return data;
}
function renderRecords(rows) {
  const tbody = $("records");
  tbody.replaceChildren();
  for (const r of rows) {
    const row = tbody.insertRow();
    cell(row, formatDay(r.date), "record-date");
    const td = row.insertCell();
    const b = document.createElement("button");
    b.type = "button";
    b.className = "record-link";
    b.textContent = r.description;
    b.addEventListener("click", () => openEdit(r));
    td.append(b);
    cell(row, r.category);
    cell(row, money.format(r.amount), "money");
  }
  $("count").textContent =
    `${rows.length} record${rows.length === 1 ? "" : "s"}`;
  message(
    "records-state",
    rows.length ? "" : "No expenses recorded. Add your first expense above.",
  );
}
async function loadRecords() {
  const seq = ++recordSequence;
  $("records").replaceChildren();
  $("count").textContent = "";
  message("records-state", "Loading expenses…");
  try {
    const result = await api("expenses");
    if (seq === recordSequence) renderRecords(result.data);
  } catch (e) {
    if (seq === recordSequence) {
      $("records").replaceChildren();
      $("count").textContent = "";
      message("records-state", e.message, "error");
    }
  }
}
function renderReport(id, rows, key, format) {
  const tbody = $(id);
  tbody.replaceChildren();
  const max = rows.reduce((max, r) => Math.max(max, r.total), 1);
  for (const item of rows) {
    const row = tbody.insertRow();
    const td = cell(row, format(item[key]));
    if (id !== "monthlyTotals") {
      const bar = document.createElement("progress");
      bar.className = "bar";
      bar.max = max;
      bar.value = item.total;
      bar.setAttribute("aria-hidden", "true");
      td.append(bar);
    }
    cell(row, money.format(item.total), "money");
  }
  if (!rows.length) {
    const td = cell(tbody.insertRow(), "No expenses in this range.", "muted");
    td.colSpan = 2;
  }
}
function clearReports() {
  for (const id of ["categoryTotals", "dailyTotals", "monthlyTotals"])
    $(id).replaceChildren();
}
async function loadReports() {
  const seq = ++reportSequence;
  const { startDate, endDate } = Object.fromEntries(new FormData(filter));
  clearReports();
  if (startDate && endDate && startDate > endDate) {
    message(
      "report-state",
      "Start date cannot be later than end date.",
      "error",
    );
    return;
  }
  message("report-state", "Loading reports…");
  const q = new URLSearchParams();
  if (startDate) q.set("startDate", startDate);
  if (endDate) q.set("endDate", endDate);
  try {
    const { data } = await api("reports?" + q);
    if (seq !== reportSequence) return;
    renderReport("categoryTotals", data.categoryTotals, "category", (s) => s);
    renderReport("dailyTotals", data.dailyTotals, "date", formatDay);
    renderReport("monthlyTotals", data.monthlyTotals, "month", (s) =>
      monthFormat.format(new Date(s + "-01T00:00:00Z")),
    );
    message(
      "report-state",
      startDate || endDate
        ? "Filtered reports · Expense records remain unfiltered."
        : "Showing all expenses.",
    );
  } catch (e) {
    if (seq === reportSequence) {
      clearReports();
      message("report-state", e.message, "error");
    }
  }
}
const reload = () => Promise.all([loadRecords(), loadReports()]);
function lock(form, on) {
  busy = on;
  for (const e of form.querySelectorAll("button,input,select")) e.disabled = on;
}
async function mutate(form, id, action, success, after) {
  if (busy) return;
  try {
    const data = action === "DELETE" ? undefined : payload(form);
    lock(form, true);
    await api(
      id ? "expenses/" + encodeURIComponent(id) : "expenses",
      action,
      data,
    );
    after();
    message("notice", success, "success");
    await reload();
  } catch (e) {
    message(form === add ? "notice" : "edit-state", e.message, "error");
  } finally {
    lock(form, false);
    if (form === edit && !$("confirm").hidden)
      edit.querySelector("button[type=submit]").disabled = true;
  }
}
add.addEventListener("submit", (e) => {
  e.preventDefault();
  mutate(add, null, "POST", "Expense added.", () => {
    add.reset();
    add.elements.date.max = today();
    add.elements.date.value = today();
  });
});
function openEdit(r) {
  if (busy) return;
  selected = r.id;
  for (const k of ["date", "description", "category", "amount"])
    edit.elements[k].value =
      k === "amount" ? Number(r[k]).toFixed(2) : String(r[k]);
  edit.elements.date.max = today();
  $("confirm").hidden = true;
  edit.querySelector("button[type=submit]").disabled = false;
  message("edit-state", "");
  dialog.showModal();
}
edit.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!$("confirm").hidden) return;
  mutate(edit, selected, "PATCH", "Expense updated.", () => dialog.close());
});
$("close-edit").addEventListener("click", () => dialog.close());
dialog.addEventListener("cancel", (e) => {
  if (busy) e.preventDefault();
});
$("ask-delete").addEventListener("click", () => {
  $("confirm").hidden = false;
  edit.querySelector("button[type=submit]").disabled = true;
  $("cancel-delete").focus();
});
$("cancel-delete").addEventListener("click", () => {
  $("confirm").hidden = true;
  edit.querySelector("button[type=submit]").disabled = false;
  $("ask-delete").focus();
});
$("delete").addEventListener("click", () =>
  mutate(edit, selected, "DELETE", "Expense deleted.", () => dialog.close()),
);
filter.addEventListener("submit", (e) => e.preventDefault());
filter.addEventListener("change", loadReports);
$("reset").addEventListener("click", () => {
  HTMLFormElement.prototype.reset.call(filter);
  loadReports();
});
$("refresh").addEventListener("click", reload);
reload();
