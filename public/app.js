/* =========================================================
   Simple Student Portal – front-end logic
   Data is kept in memory and resets when the page is refreshed.
   ========================================================= */
"use strict";

/* ---------- DATA STORES (D1 User, D2 Assignment, D3 Message, D4 Profile) ---------- */
const users = {                       // D1: User
  student1:  { password: "pass123", role: "Student" },
  lecturer1: { password: "pass123", role: "Lecturer" }
};
const profiles = {                    // D4: Profile
  student1:  { name: "Ali Ahmad",     email: "ali@student.uni.edu", phone: "0123456789", address: "Kuala Lumpur" },
  lecturer1: { name: "Dr. Sarah Lim", email: "sarah@uni.edu",       phone: "0198765432", address: "Petaling Jaya" }
};
const assignments = [];               // D2: Assignment
const messages = [                    // D3: Message
  { from: "lecturer1", to: "student1", text: "Welcome to the module! Please check the brief.", time: now() }
];
const grades = [
  { module: "Secure Software Design", grade: "A-", attendance: "92%" },
  { module: "Network Security",       grade: "B+", attendance: "85%" },
  { module: "Web Development",        grade: "A",  attendance: "97%" }
];
const auditLog = [];

/* ---------- Session state ---------- */
let currentUser = null;
let pendingUser = null;
let currentOtp = null;
let pendingProfile = null;
let confirmCode = null;
let failedAttempts = 0;
let lockedUntil = 0;
let captchaAnswer = 0;

const allowedPages = {
  Student:  ["dashboard", "upload", "messages", "profile"],
  Lecturer: ["dashboard", "view", "messages", "profile"]
};

/* ---------- Helpers ---------- */
function now() { return new Date().toLocaleString(); }
function $(id) { return document.getElementById(id); }

function code6() {
  // Cryptographically random 6-digit code
  const arr = new Uint32Array(1);
  window.crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

function showMsg(boxId, type, text) {
  const box = $(boxId);
  clear(box);
  const p = document.createElement("p");
  p.className = "msg " + type;
  p.textContent = text;               // textContent = no HTML injection
  box.appendChild(p);
}

function sendEmail(to, text) {        // External entity: Email gateway (simulated)
  const list = $("emailList");
  const empty = list.querySelector(".empty");
  if (empty) empty.remove();
  const d = document.createElement("div");
  d.textContent = "To " + to + ": " + text;
  list.prepend(d);
}

function log(action) {                // Repudiation control: audit trail
  auditLog.unshift({ time: now(), user: currentUser || pendingUser || "-", action: action });
}

function newCaptcha() {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  captchaAnswer = a + b;
  $("captchaQ").textContent = a + " + " + b + " = ?";
}

function fillTable(tbodyId, rows, emptyText) {
  const tb = $(tbodyId);
  clear(tb);
  if (rows.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "empty";
    td.textContent = emptyText || "Nothing here yet.";
    tr.appendChild(td);
    tb.appendChild(tr);
    return;
  }
  rows.forEach(function (r) {
    const tr = document.createElement("tr");
    r.forEach(function (cell) {
      const td = document.createElement("td");
      if (cell instanceof Node) td.appendChild(cell); else td.textContent = cell;
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
}

function badge(text) {
  const s = document.createElement("span");
  s.className = "badge";
  s.textContent = "✔ " + text;
  return s;
}

/* =========================================================
   PROCESS 1: LOGIN (password + CAPTCHA + OTP + lockout)
   ========================================================= */
$("loginForm").addEventListener("submit", function (e) {
  e.preventDefault();

  if (Date.now() < lockedUntil) {
    const secs = Math.ceil((lockedUntil - Date.now()) / 1000);
    showMsg("loginMsg", "err", "Too many failed attempts. Try again in " + secs + " seconds.");
    return;
  }

  const u = $("username").value.trim();
  const p = $("password").value;

  if (parseInt($("captcha").value, 10) !== captchaAnswer) {
    showMsg("loginMsg", "err", "Oops, wrong CAPTCHA answer.");
    newCaptcha();
    $("captcha").value = "";
    return;
  }

  if (!Object.prototype.hasOwnProperty.call(users, u) || users[u].password !== p) {
    failedAttempts++;
    newCaptcha();
    $("captcha").value = "";
    if (failedAttempts >= 3) {
      lockedUntil = Date.now() + 30000;
      failedAttempts = 0;
      showMsg("loginMsg", "err", "Account locked for 30 seconds after 3 failed attempts.");
    } else {
      // Generic message: does not reveal whether the username exists
      showMsg("loginMsg", "err", "Invalid username or password.");
    }
    return;
  }

  failedAttempts = 0;
  pendingUser = u;
  currentOtp = code6();
  sendEmail(profiles[u].email, "Your login OTP is " + currentOtp);
  $("loginForm").classList.add("hidden");
  $("otpForm").classList.remove("hidden");
  clear($("loginMsg"));
});

$("otpForm").addEventListener("submit", function (e) {
  e.preventDefault();
  if ($("otp").value.trim() !== currentOtp) {
    showMsg("loginMsg", "err", "Invalid OTP.");
    return;
  }
  currentUser = pendingUser;
  pendingUser = null;
  currentOtp = null;
  log("Logged in");
  startSession();
});

function startSession() {
  const role = users[currentUser].role;
  $("whoAmI").textContent = (role === "Student" ? "🧑‍🎓 " : "👩‍🏫 ") + profiles[currentUser].name;
  $("topBar").classList.remove("hidden");
  $("navBar").classList.remove("hidden");
  $("page-login").classList.add("hidden");

  // Role-based menu
  const menu = role === "Student"
    ? [["dashboard", "🏠 Dashboard"], ["upload", "📤 Submit Assignment"], ["messages", "💌 Messages"], ["profile", "🙂 Profile"]]
    : [["dashboard", "🏠 Dashboard"], ["view", "📚 View Assignments"], ["messages", "💌 Messages"], ["profile", "🙂 Profile"]];

  const nav = $("navBar");
  clear(nav);
  menu.forEach(function (item) {
    const a = document.createElement("a");
    a.textContent = item[1];
    a.dataset.page = item[0];
    a.addEventListener("click", function () { showPage(item[0]); });
    nav.appendChild(a);
  });
  showPage("dashboard");
}

function logout() {
  log("Logged out");
  currentUser = null;
  $("topBar").classList.add("hidden");
  $("navBar").classList.add("hidden");
  document.querySelectorAll("main > section").forEach(function (s) { s.classList.add("hidden"); });
  $("page-login").classList.remove("hidden");
  $("loginForm").reset();
  $("otpForm").reset();
  $("loginForm").classList.remove("hidden");
  $("otpForm").classList.add("hidden");
  clear($("loginMsg"));
  newCaptcha();
}
$("logoutBtn").addEventListener("click", logout);

/* ---------- Page switching with role check ---------- */
function showPage(id) {
  if (!currentUser) return;
  const role = users[currentUser].role;
  if (allowedPages[role].indexOf(id) === -1) {   // Elevation of privilege check
    return;
  }
  document.querySelectorAll("main > section").forEach(function (s) { s.classList.add("hidden"); });
  $("page-" + id).classList.remove("hidden");
  document.querySelectorAll("nav a").forEach(function (a) {
    a.classList.toggle("active", a.dataset.page === id);
  });

  if (id === "dashboard") renderDashboard();
  if (id === "upload")    renderMySubs();
  if (id === "view")      renderAllSubs();
  if (id === "messages")  renderMessages();
  if (id === "profile")   loadProfile();
}

/* ---------- Dashboard ---------- */
function renderDashboard() {
  const role = users[currentUser].role;
  const firstName = profiles[currentUser].name.split(" ")[0];
  $("welcomeText").textContent = "Hi " + firstName + "! 🌸";

  const inboxCount = messages.filter(function (m) { return m.to === currentUser; }).length;
  const stats = role === "Student"
    ? [["📘", grades.length, "Modules"],
       ["📤", assignments.filter(function (a) { return a.student === currentUser; }).length, "Submissions"],
       ["💌", inboxCount, "Messages"]]
    : [["📚", assignments.length, "Submissions Received"],
       ["🧑‍🎓", Object.keys(users).filter(function (u) { return users[u].role === "Student"; }).length, "Students"],
       ["💌", inboxCount, "Messages"]];

  const box = $("statBoxes");
  clear(box);
  stats.forEach(function (s) {
    const d = document.createElement("div");
    d.className = "stat";
    ["icon", "num", "lbl"].forEach(function (cls, i) {
      const el = document.createElement("div");
      el.className = cls;
      el.textContent = s[i];
      d.appendChild(el);
    });
    box.appendChild(d);
  });

  $("gradesCard").classList.toggle("hidden", role !== "Student");
  fillTable("gradesTable", grades.map(function (g) { return [g.module, g.grade, g.attendance]; }));
  fillTable("logTable", auditLog.slice(0, 8).map(function (l) { return [l.time, l.user, l.action]; }));
}

/* =========================================================
   PROCESS 2: ASSIGNMENT UPLOAD (validation + AV scan)
   ========================================================= */
const ALLOWED_EXT = ["pdf", "docx", "zip"];
const MAX_SIZE = 5 * 1024 * 1024;

$("uploadForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const f = $("file").files[0];
  if (!f) return;

  const ext = f.name.split(".").pop().toLowerCase();
  if (ALLOWED_EXT.indexOf(ext) === -1) {
    showMsg("uploadMsg", "err", "Rejected: only PDF, DOCX or ZIP files are allowed.");
    log("Upload rejected (file type): " + f.name);
    return;
  }
  if (f.size > MAX_SIZE) {
    showMsg("uploadMsg", "err", "Rejected: file is larger than 5 MB.");
    log("Upload rejected (size): " + f.name);
    return;
  }

  // Simulated anti-virus scan (external entity)
  $("uploadBtn").disabled = true;
  showMsg("uploadMsg", "info", "🔍 Scanning file with anti-virus...");
  const bar = $("scanBar");
  bar.classList.remove("hidden");
  let pct = 0;
  const timer = setInterval(function () {
    pct += 20;
    bar.firstElementChild.style.width = pct + "%";
    if (pct < 100) return;

    clearInterval(timer);
    $("uploadBtn").disabled = false;
    setTimeout(function () {
      bar.classList.add("hidden");
      bar.firstElementChild.style.width = "0";
    }, 400);

    // Demo: any file name containing "virus" is treated as infected
    if (f.name.toLowerCase().indexOf("virus") !== -1) {
      showMsg("uploadMsg", "err", "🚫 Blocked: malware detected in " + f.name + ". File was not saved.");
      log("Upload blocked by AV: " + f.name);
      return;
    }
    assignments.push({ student: currentUser, module: $("module").value, file: f.name, time: now(), scan: "Clean" });
    showMsg("uploadMsg", "ok", "🎉 Uploaded! Your file passed the virus scan.");
    log("Submitted assignment: " + f.name);
    $("uploadForm").reset();
    renderMySubs();
  }, 250);
});

function renderMySubs() {
  fillTable("mySubs",
    assignments
      .filter(function (a) { return a.student === currentUser; })
      .map(function (a) { return [a.module, a.file, a.time, badge(a.scan)]; }),
    "No submissions yet.");
}

/* =========================================================
   PROCESS 3: VIEW ASSIGNMENT (lecturer only)
   ========================================================= */
function renderAllSubs() {
  fillTable("allSubs",
    assignments.map(function (a) { return [profiles[a.student].name, a.module, a.file, a.time, badge(a.scan)]; }),
    "No assignments yet. Log in as student1 to submit one.");
}

/* =========================================================
   PROCESS 4: MESSAGING (role check + safe output)
   ========================================================= */
function renderMessages() {
  const myRole = users[currentUser].role;
  const sel = $("msgTo");
  clear(sel);
  // Students can only message lecturers, lecturers can only message students
  Object.keys(users)
    .filter(function (u) { return users[u].role !== myRole; })
    .forEach(function (u) {
      const o = document.createElement("option");
      o.value = u;
      o.textContent = profiles[u].name + " (" + users[u].role + ")";
      sel.appendChild(o);
    });

  const box = $("inbox");
  clear(box);
  const mine = messages.filter(function (m) { return m.to === currentUser || m.from === currentUser; });
  if (mine.length === 0) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "No messages yet.";
    box.appendChild(p);
    return;
  }
  mine.slice().reverse().forEach(function (m) {
    const d = document.createElement("div");
    d.className = "message-item";
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = (m.from === currentUser
      ? "You → " + profiles[m.to].name
      : profiles[m.from].name + " → You") + " · " + m.time;
    const body = document.createElement("div");
    body.textContent = m.text;        // shown as plain text, scripts never run
    d.appendChild(meta);
    d.appendChild(body);
    box.appendChild(d);
  });
}

$("msgForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const to = $("msgTo").value;
  const text = $("msgText").value.trim();
  if (!Object.prototype.hasOwnProperty.call(users, to) || users[to].role === users[currentUser].role) {
    showMsg("msgMsg", "err", "You are not allowed to message this user.");
    return;
  }
  if (text.length === 0) return;
  messages.push({ from: currentUser, to: to, text: text, time: now() });
  log("Sent message to " + to);
  showMsg("msgMsg", "ok", "💌 Message sent!");
  $("msgText").value = "";
  renderMessages();
});

/* =========================================================
   PROCESS 5: PROFILE UPDATE (validation + email confirmation)
   ========================================================= */
function loadProfile() {
  const p = profiles[currentUser];
  $("pName").value = p.name;
  $("pEmail").value = p.email;
  $("pPhone").value = p.phone;
  $("pAddress").value = p.address;
  $("profileForm").classList.remove("hidden");
  $("confirmForm").classList.add("hidden");
  clear($("profileMsg"));
}

$("profileForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const data = {
    name: $("pName").value.trim(),
    email: $("pEmail").value.trim(),
    phone: $("pPhone").value.trim(),
    address: $("pAddress").value.trim()
  };
  if (!/^[A-Za-z .'-]{2,50}$/.test(data.name)) {
    showMsg("profileMsg", "err", "Name may only contain letters, spaces and . ' -");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    showMsg("profileMsg", "err", "Please enter a valid email address.");
    return;
  }
  if (!/^\d{10,11}$/.test(data.phone)) {
    showMsg("profileMsg", "err", "Phone number must be 10–11 digits.");
    return;
  }
  if (data.address.length > 200) {
    showMsg("profileMsg", "err", "Address must be 200 characters or fewer.");
    return;
  }
  pendingProfile = data;
  confirmCode = code6();
  sendEmail(profiles[currentUser].email, "Confirm your profile change with code " + confirmCode);
  $("profileForm").classList.add("hidden");
  $("confirmForm").classList.remove("hidden");
  clear($("profileMsg"));
});

$("confirmForm").addEventListener("submit", function (e) {
  e.preventDefault();
  if ($("confirmCode").value.trim() !== confirmCode) {
    showMsg("profileMsg", "err", "Incorrect confirmation code.");
    return;
  }
  profiles[currentUser] = pendingProfile;
  pendingProfile = null;
  confirmCode = null;
  log("Updated profile");
  $("confirmForm").reset();
  loadProfile();
  const role = users[currentUser].role;
  $("whoAmI").textContent = (role === "Student" ? "🧑‍🎓 " : "👩‍🏫 ") + profiles[currentUser].name;
  showMsg("profileMsg", "ok", "✅ Profile updated successfully.");
});

/* ---------- Start ---------- */
newCaptcha();
