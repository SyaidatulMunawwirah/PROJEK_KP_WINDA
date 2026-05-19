const STORAGE_KEY = "snp_leave_system_v1";

const roleLabels = {
  employee: "Karyawan",
  supervisor: "Atasan",
  hrd: "HRD"
};

const statusLabels = {
  pending_supervisor: "Menunggu Atasan",
  supervisor_approved: "Menunggu HRD",
  hrd_verified: "Disetujui HRD",
  rejected: "Ditolak"
};

const leaveTypes = [
  "Cuti Tahunan",
  "Cuti Melahirkan",
  "Cuti Ibadah Haji",
  "Izin Resmi",
  "Cuti Khusus"
];

let state = loadState();
let currentView = "dashboard";
let showRequestForm = false;
let detailRequestId = null;
let selectedControlEmployeeId = "";
let reportFilters = {
  status: "all",
  month: "all"
};
let pdfLogoPromise = null;

function seedState() {
  return {
    employees: [
      {
        id: "EMP001",
        nik: "0371011369990002",
        name: "Randi Nabutu",
        role: "employee",
        position: "Mekanik",
        division: "Maintenance",
        location: "Kantor Cabang Bali",
        supervisorId: "EMP003",
        carryOver: 2.5,
        annualQuota: 12,
        phone: "085262269217"
      },
      {
        id: "EMP002",
        nik: "0371011369990003",
        name: "Riana",
        role: "employee",
        position: "Admin Produksi",
        division: "Produksi",
        location: "Head Office",
        supervisorId: "EMP005",
        carryOver: 0,
        annualQuota: 12,
        phone: "081234567890"
      },
      {
        id: "EMP003",
        nik: "0371011369990004",
        name: "Andi Wijaya",
        role: "supervisor",
        position: "Supervisor Maintenance",
        division: "Maintenance",
        location: "Kantor Cabang Bali",
        supervisorId: "EMP005",
        carryOver: 1,
        annualQuota: 12,
        phone: "081298765432"
      },
      {
        id: "EMP004",
        nik: "0371011369990005",
        name: "Dewi Lestari",
        role: "hrd",
        position: "HRD",
        division: "Human Resource",
        location: "Head Office",
        supervisorId: "EMP005",
        carryOver: 0,
        annualQuota: 12,
        phone: "081122334455"
      },
      {
        id: "EMP005",
        nik: "0371011369990006",
        name: "Sari Putri",
        role: "supervisor",
        position: "Kepala Cabang",
        division: "Operasional",
        location: "Head Office",
        supervisorId: "",
        carryOver: 0,
        annualQuota: 12,
        phone: "081177889900"
      }
    ],
    accounts: [
      { username: "randi", password: "123456", role: "employee", employeeId: "EMP001" },
      { username: "andi", password: "123456", role: "supervisor", employeeId: "EMP003" },
      { username: "hrd", password: "123456", role: "hrd", employeeId: "EMP004" }
    ],
    requests: [
      {
        id: "CUTI-2026-0001",
        employeeId: "EMP001",
        type: "Cuti Tahunan",
        customType: "Pribadi",
        startDate: "2026-01-02",
        endDate: "2026-01-02",
        returnDate: "2026-01-05",
        days: 1,
        debtDays: 0,
        handoverTo: "Budi Santoso",
        handoverNote: "Pekerjaan servis harian dialihkan sementara",
        phone: "085262269217",
        reason: "Keperluan keluarga",
        status: "hrd_verified",
        createdAt: "2026-01-01T09:12:00.000Z",
        supervisorBy: "EMP003",
        supervisorAt: "2026-01-01T11:15:00.000Z",
        hrdBy: "EMP004",
        hrdAt: "2026-01-01T14:20:00.000Z",
        notes: "Arsip digital sudah diterima"
      },
      {
        id: "CUTI-2026-0002",
        employeeId: "EMP002",
        type: "Cuti Tahunan",
        customType: "Pribadi",
        startDate: "2026-05-20",
        endDate: "2026-05-22",
        returnDate: "2026-05-25",
        days: 3,
        debtDays: 0,
        handoverTo: "Maya",
        handoverNote: "Rekap produksi harian",
        phone: "081234567890",
        reason: "Urusan keluarga",
        status: "pending_supervisor",
        createdAt: "2026-05-16T08:30:00.000Z",
        supervisorBy: "",
        supervisorAt: "",
        hrdBy: "",
        hrdAt: "",
        notes: ""
      }
    ],
    session: null
  };
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return seedState();
  try {
    const parsed = JSON.parse(raw);
    return { ...seedState(), ...parsed };
  } catch (error) {
    return seedState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function resetData() {
  state = seedState();
  saveState();
  currentView = "dashboard";
  showRequestForm = false;
  detailRequestId = null;
  selectedControlEmployeeId = "";
  showToast("Data contoh berhasil dikembalikan.");
  render();
}

function getSessionUser() {
  if (!state.session) return null;
  const account = state.accounts.find((item) => item.username === state.session.username);
  if (!account) return null;
  return {
    ...account,
    employee: getEmployee(account.employeeId)
  };
}

function getEmployee(id) {
  return state.employees.find((item) => item.id === id);
}

function getSupervisorName(id) {
  return getEmployee(id)?.name || "-";
}

function affectsBalance(type) {
  return type === "Cuti Tahunan";
}

function initialBalance(employee) {
  return Number(employee.annualQuota || 0) + Number(employee.carryOver || 0);
}

function getVerifiedRequests(employeeId) {
  return state.requests
    .filter((item) => item.employeeId === employeeId && item.status === "hrd_verified")
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
}

function getUsedLeave(employeeId) {
  return getVerifiedRequests(employeeId)
    .filter((item) => affectsBalance(item.type))
    .reduce((total, item) => total + Number(item.days || 0), 0);
}

function getBalance(employeeId) {
  const employee = getEmployee(employeeId);
  if (!employee) return 0;
  return roundHalf(initialBalance(employee) - getUsedLeave(employeeId));
}

function getVisibleRequests() {
  const user = getSessionUser();
  if (!user) return [];
  if (user.role === "hrd") return [...state.requests];
  if (user.role === "supervisor") {
    const teamIds = state.employees
      .filter((item) => item.supervisorId === user.employeeId)
      .map((item) => item.id);
    return state.requests.filter(
      (item) => teamIds.includes(item.employeeId) || item.employeeId === user.employeeId
    );
  }
  return state.requests.filter((item) => item.employeeId === user.employeeId);
}

function getTeamRequestsForApproval() {
  const user = getSessionUser();
  if (!user) return [];
  if (user.role === "supervisor") {
    const teamIds = state.employees
      .filter((item) => item.supervisorId === user.employeeId)
      .map((item) => item.id);
    return state.requests.filter(
      (item) => item.status === "pending_supervisor" && teamIds.includes(item.employeeId)
    );
  }
  if (user.role === "hrd") {
    return state.requests.filter((item) => item.status === "supervisor_approved");
  }
  return [];
}

function getControlEmployees() {
  const user = getSessionUser();
  if (!user) return [];
  if (user.role === "hrd") return state.employees;
  if (user.role === "supervisor") {
    const team = state.employees.filter((item) => item.supervisorId === user.employeeId);
    return [user.employee, ...team].filter(Boolean);
  }
  return [user.employee];
}

function formatDate(dateString) {
  if (!dateString) return "-";
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function formatDateLong(dateString) {
  if (!dateString) return "-";
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

function formatDateTime(dateString) {
  if (!dateString) return "-";
  return new Date(dateString).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function roundHalf(value) {
  return Math.round(Number(value || 0) * 2) / 2;
}

function calculateWorkdays(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (end < start) return 0;
  let count = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    if (isCompanyWorkday(cursor)) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

function isCompanyWorkday(date) {
  return date.getDay() !== 0;
}

function nextWorkday(dateString) {
  if (!dateString) return "";
  const date = new Date(`${dateString}T00:00:00`);
  do {
    date.setDate(date.getDate() + 1);
  } while (!isCompanyWorkday(date));
  return toDateInputValue(date);
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayInputValue() {
  return toDateInputValue(new Date());
}

function requestPeriod(request) {
  if (request.startDate === request.endDate) return formatDate(request.startDate);
  return `${formatDate(request.startDate)} - ${formatDate(request.endDate)}`;
}

function newRequestId() {
  const year = new Date().getFullYear();
  const count = state.requests.filter((item) => item.id.includes(`CUTI-${year}`)).length + 1;
  return `CUTI-${year}-${String(count).padStart(4, "0")}`;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2400);
}

function scrollPageTop() {
  window.requestAnimationFrame(() => window.scrollTo(0, 0));
}

function render() {
  if (!getSessionUser()) {
    renderLogin();
    return;
  }
  renderApp();
}

function renderLogin() {
  const app = document.getElementById("app");
  app.innerHTML = `
    <main class="login-shell">
      <section class="login-hero">
        <div class="brand-row">
          <div class="logo-mark"><img src="assets/logo-snp-cropped.jpg" alt="Logo PT SNP Indonesia" /></div>
          <div>
            <div class="brand-title">PT SNP Indonesia</div>
            <div class="brand-subtitle">Sistem Informasi Cuti Karyawan</div>
          </div>
        </div>
        <div class="hero-copy">
          <h1>Pengajuan cuti dan kartu kontrol dalam satu website.</h1>
          <p>Project KP ini mengubah formulir F-1 dan kartu kontrol F-2 menjadi proses digital: karyawan mengajukan cuti, atasan menyetujui, lalu HRD mencatat saldo secara otomatis.</p>
        </div>
        <div class="flow-strip">
          <div class="flow-step"><span>1</span><strong>Isi Form</strong><div class="muted">Karyawan membuat pengajuan cuti.</div></div>
          <div class="flow-step"><span>2</span><strong>Approval</strong><div class="muted">Atasan memeriksa pengajuan.</div></div>
          <div class="flow-step"><span>3</span><strong>Verifikasi</strong><div class="muted">HRD menerima dan mengarsipkan.</div></div>
          <div class="flow-step"><span>4</span><strong>Kontrol</strong><div class="muted">Saldo cuti tercatat otomatis.</div></div>
        </div>
      </section>
      <section class="login-panel">
        <div class="login-card">
          <h2>Masuk Sistem</h2>
          <p class="muted">Masukkan username dan password untuk mengakses sistem.</p>
          <form id="loginForm">
            <div class="field">
              <label for="username">Username</label>
              <input id="username" name="username" autocomplete="username" required />
            </div>
            <div class="field">
              <label for="password">Password</label>
              <input id="password" name="password" type="password" autocomplete="current-password" required />
            </div>
            <button class="button full" type="submit">Masuk</button>
          </form>
        </div>
      </section>
    </main>
  `;

  document.getElementById("loginForm").addEventListener("submit", handleLogin);
}

function handleLogin(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const username = String(form.get("username")).trim().toLowerCase();
  const password = String(form.get("password")).trim();
  const account = state.accounts.find(
    (item) => item.username.toLowerCase() === username && item.password === password
  );
  if (!account) {
    showToast("Username atau password belum sesuai.");
    return;
  }
  state.session = { username: account.username };
  saveState();
  currentView = "dashboard";
  render();
  scrollPageTop();
}

function renderApp() {
  const user = getSessionUser();
  const app = document.getElementById("app");
  const navItems = [
    ["dashboard", "Dashboard"],
    ["requests", "Pengajuan Cuti"],
    ...(user.role === "supervisor" || user.role === "hrd" ? [["approval", "Persetujuan"]] : []),
    ["control", "Kartu Kontrol"],
    ...(user.role === "hrd" ? [["employees", "Data Karyawan"]] : []),
    ["reports", "Laporan"]
  ];

  app.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand-row">
          <div class="logo-mark"><img src="assets/logo-snp-cropped.jpg" alt="Logo PT SNP Indonesia" /></div>
          <div>
            <div class="brand-title">Sistem Cuti</div>
            <div class="brand-subtitle">PT SNP Indonesia</div>
          </div>
        </div>
        <div class="profile-mini">
          <strong>${escapeHTML(user.employee?.name || user.username)}</strong>
          <div class="muted">${escapeHTML(user.employee?.position || "-")}</div>
          <div style="margin-top:10px"><span class="role-pill">${roleLabels[user.role]}</span></div>
        </div>
        <nav class="nav-list" aria-label="Menu utama">
          ${navItems
            .map(
              ([key, label]) =>
                `<button data-view="${key}" class="${currentView === key ? "active" : ""}">${label}</button>`
            )
            .join("")}
        </nav>
        <button class="button secondary" data-action="logout">Keluar</button>
      </aside>
      <main class="main">
        ${renderCurrentView()}
      </main>
    </div>
    ${detailRequestId ? renderDetailModal(detailRequestId) : ""}
  `;

  bindAppEvents();
}

function renderCurrentView() {
  if (currentView === "requests") return renderRequestsView();
  if (currentView === "approval") return renderApprovalView();
  if (currentView === "control") return renderControlView();
  if (currentView === "employees") return renderEmployeesView();
  if (currentView === "reports") return renderReportsView();
  return renderDashboardView();
}

function renderTopbar(title, subtitle, actions = "") {
  return `
    <div class="topbar">
      <div class="section-title">
        <h2>${title}</h2>
        <p>${subtitle}</p>
      </div>
      <div class="actions">${actions}</div>
    </div>
  `;
}

function renderDashboardView() {
  const user = getSessionUser();
  const visibleRequests = getVisibleRequests();
  const now = new Date();
  const currentMonthApproved = visibleRequests.filter((item) => {
    if (item.status !== "hrd_verified" || !item.hrdAt) return false;
    const date = new Date(item.hrdAt);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }).length;
  const pendingForRole =
    user.role === "hrd"
      ? state.requests.filter((item) => item.status === "supervisor_approved").length
      : user.role === "supervisor"
        ? getTeamRequestsForApproval().length
        : visibleRequests.filter((item) => ["pending_supervisor", "supervisor_approved"].includes(item.status)).length;

  const metrics =
    user.role === "employee"
      ? [
          ["Sisa Cuti", `${getBalance(user.employeeId)} HK`],
          ["Pengajuan Aktif", pendingForRole],
          ["Disetujui Bulan Ini", currentMonthApproved],
          ["Total Riwayat", visibleRequests.length]
        ]
      : user.role === "supervisor"
        ? [
            ["Anggota Tim", state.employees.filter((item) => item.supervisorId === user.employeeId).length],
            ["Butuh Approval", pendingForRole],
            ["Disetujui Bulan Ini", currentMonthApproved],
            ["Total Pengajuan", visibleRequests.length]
          ]
        : [
            ["Total Karyawan", state.employees.length],
            ["Menunggu HRD", pendingForRole],
            ["Disetujui Bulan Ini", currentMonthApproved],
            [
              "Rata-rata Sisa",
              `${roundHalf(
                state.employees.reduce((total, item) => total + getBalance(item.id), 0) /
                  Math.max(state.employees.length, 1)
              )} HK`
            ]
          ];

  const recent = [...visibleRequests]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  return `
    ${renderTopbar(
      "Dashboard",
      "Ringkasan proses pengajuan dan pencatatan cuti PT SNP Indonesia.",
      `<button class="button secondary" data-action="reset-data">Reset Data Demo</button>`
    )}
    <section class="metrics">
      ${metrics
        .map(
          ([label, value]) => `
          <div class="metric-card">
            <span>${label}</span>
            <strong>${value}</strong>
          </div>
        `
        )
        .join("")}
    </section>
    <section class="grid-2">
      <div class="table-card">
        <h3>Pengajuan Terbaru</h3>
        ${renderRequestTable(recent, { compact: true })}
      </div>
      <div class="card">
        <h3>Alur Sistem</h3>
        <div class="timeline">
          <div class="timeline-item"><div class="timeline-number">1</div><div><strong>Karyawan</strong><div class="muted">Mengisi formulir pengajuan cuti digital.</div></div></div>
          <div class="timeline-item"><div class="timeline-number">2</div><div><strong>Atasan</strong><div class="muted">Menyetujui atau menolak pengajuan sesuai kondisi pekerjaan.</div></div></div>
          <div class="timeline-item"><div class="timeline-number">3</div><div><strong>HRD</strong><div class="muted">Memverifikasi pengajuan dan memperbarui catatan cuti.</div></div></div>
          <div class="timeline-item"><div class="timeline-number">4</div><div><strong>Kartu Kontrol</strong><div class="muted">Riwayat dan saldo cuti tersusun otomatis per karyawan.</div></div></div>
        </div>
      </div>
    </section>
  `;
}

function renderRequestsView() {
  const user = getSessionUser();
  const requests = getVisibleRequests().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const employee = user.employee;
  const formActions =
    user.role === "employee"
      ? `<button class="button" data-action="toggle-request-form">${showRequestForm ? "Tutup Form" : "Ajukan Cuti"}</button>`
      : "";

  return `
    ${renderTopbar(
      "Pengajuan Cuti",
      "Daftar pengajuan cuti yang sesuai dengan hak akses pengguna.",
      formActions
    )}
    ${
      user.role === "employee"
        ? `
      <section class="form-card ${showRequestForm ? "" : "hidden"}">
        <h3>Formulir Pengajuan Cuti</h3>
        <p class="muted">Data karyawan diisi otomatis dari profil. Jumlah HK dihitung Senin sampai Sabtu dan masih bisa disesuaikan.</p>
        <form id="requestForm">
          <div class="form-grid">
            <div class="field">
              <label>Nama</label>
              <input value="${escapeHTML(employee.name)}" disabled />
            </div>
            <div class="field">
              <label>NIK</label>
              <input value="${escapeHTML(employee.nik)}" disabled />
            </div>
            <div class="field">
              <label>Jabatan</label>
              <input value="${escapeHTML(employee.position)}" disabled />
            </div>
            <div class="field">
              <label>Divisi/Dept</label>
              <input value="${escapeHTML(employee.division)}" disabled />
            </div>
            <div class="field">
              <label>Lokasi Kerja</label>
              <input value="${escapeHTML(employee.location)}" disabled />
            </div>
            <div class="field">
              <label>Sisa Cuti Saat Ini</label>
              <input value="${getBalance(employee.id)} HK" disabled />
            </div>
            <div class="field">
              <label for="type">Keperluan Cuti</label>
              <select id="type" name="type" required>
                ${leaveTypes.map((type) => `<option value="${type}">${type}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="customType">Keterangan Jenis Cuti</label>
              <input id="customType" name="customType" placeholder="Contoh: pribadi, cuti haji, izin resmi" />
            </div>
            <div class="field">
              <label for="startDate">Dari Tanggal</label>
              <input id="startDate" name="startDate" type="date" required />
            </div>
            <div class="field">
              <label for="endDate">Sampai Tanggal</label>
              <input id="endDate" name="endDate" type="date" required />
            </div>
            <div class="field">
              <label for="days">Jumlah Cuti (HK)</label>
              <input id="days" name="days" type="number" step="0.5" min="0.5" required />
            </div>
            <div class="field">
              <label for="returnDate">Masuk Kembali</label>
              <input id="returnDate" name="returnDate" type="date" required />
            </div>
            <div class="field">
              <label for="handoverTo">Pelimpahan Tugas Kepada</label>
              <input id="handoverTo" name="handoverTo" placeholder="Nama rekan kerja" required />
            </div>
            <div class="field">
              <label for="phone">No. Telp Selama Cuti</label>
              <input id="phone" name="phone" value="${escapeHTML(employee.phone)}" required />
            </div>
            <div class="field span-2">
              <label for="handoverNote">Catatan Pelimpahan Tugas</label>
              <textarea id="handoverNote" name="handoverNote" placeholder="Tuliskan pekerjaan yang dialihkan sementara"></textarea>
            </div>
            <div class="field span-2">
              <label for="reason">Alasan/Keterangan</label>
              <textarea id="reason" name="reason" required></textarea>
            </div>
          </div>
          <div class="actions">
            <button class="button secondary" type="button" data-action="toggle-request-form">Batal</button>
            <button class="button" type="submit">Kirim Pengajuan</button>
          </div>
        </form>
      </section>
    `
        : ""
    }
    <section class="table-card">
      <div class="toolbar">
        <h3>Riwayat Pengajuan</h3>
      </div>
      ${renderRequestTable(requests)}
    </section>
  `;
}

function renderApprovalView() {
  const user = getSessionUser();
  const requests = getTeamRequestsForApproval().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const subtitle =
    user.role === "hrd"
      ? "Pengajuan yang sudah disetujui atasan dan menunggu pencatatan HRD."
      : "Pengajuan dari anggota tim yang menunggu persetujuan atasan.";

  return `
    ${renderTopbar("Persetujuan", subtitle)}
    <section class="table-card">
      <h3>Daftar Menunggu Tindakan</h3>
      ${renderRequestTable(requests, { approval: true })}
    </section>
  `;
}

function renderControlView() {
  const employees = getControlEmployees();
  const defaultId = selectedControlEmployeeId || employees[0]?.id || "";
  selectedControlEmployeeId = employees.some((item) => item.id === defaultId) ? defaultId : employees[0]?.id || "";
  const employee = getEmployee(selectedControlEmployeeId);

  return `
    ${renderTopbar(
      "Kartu Kontrol Cuti",
      "Riwayat cuti digital yang menggantikan kartu kontrol manual F-2.",
      `<button class="button secondary" data-action="download-control-pdf">Download Kartu Kontrol PDF</button>`
    )}
    <section class="table-card">
      <div class="toolbar">
        <div class="filters">
          <label for="controlEmployee"><strong>Karyawan</strong></label>
          <select id="controlEmployee">
            ${employees
              .map(
                (item) =>
                  `<option value="${item.id}" ${item.id === selectedControlEmployeeId ? "selected" : ""}>${escapeHTML(
                    item.name
                  )} - ${escapeHTML(item.position)}</option>`
              )
              .join("")}
          </select>
        </div>
      </div>
      ${employee ? renderControlContent(employee) : `<div class="empty">Belum ada data karyawan.</div>`}
    </section>
  `;
}

function renderControlContent(employee) {
  const verified = getVerifiedRequests(employee.id);
  const balance = getBalance(employee.id);
  const used = getUsedLeave(employee.id);
  const specialLeave = verified
    .filter((item) => !affectsBalance(item.type))
    .reduce((total, item) => total + Number(item.days || 0), 0);

  return `
    <div class="balance-banner">
      <div><span>Nama</span><strong>${escapeHTML(employee.name)}</strong></div>
      <div><span>Jabatan</span><strong>${escapeHTML(employee.position)}</strong></div>
      <div><span>Total Hak Cuti</span><strong>${initialBalance(employee)} HK</strong></div>
      <div><span>Sisa Saldo</span><strong>${balance} HK</strong></div>
    </div>
    <div class="balance-banner">
      <div><span>Sisa Periode Lalu</span><strong>${employee.carryOver} HK</strong></div>
      <div><span>Saldo Tahun Ini</span><strong>${employee.annualQuota} HK</strong></div>
      <div><span>Cuti Tahunan Terpakai</span><strong>${used} HK</strong></div>
      <div><span>Cuti Khusus</span><strong>${specialLeave} HK</strong></div>
    </div>
    ${renderControlTable(employee)}
  `;
}

function renderControlTable(employee) {
  const year = new Date().getFullYear();
  let runningBalance = initialBalance(employee);
  const rows = [
    {
      no: "",
      from: "",
      to: "",
      note: `Sisa Saldo Cuti Th ${year - 1}`,
      special: "",
      used: "",
      balance: employee.carryOver,
      hangus: ""
    },
    {
      no: "",
      from: "",
      to: "",
      note: `Saldo Cuti Th ${year}`,
      special: "",
      used: "",
      balance: employee.annualQuota,
      hangus: ""
    },
    {
      no: "",
      from: "",
      to: "",
      note: "Total Cuti",
      special: "",
      used: "",
      balance: initialBalance(employee),
      hangus: ""
    }
  ];

  getVerifiedRequests(employee.id).forEach((request, index) => {
    const isAnnual = affectsBalance(request.type);
    if (isAnnual) runningBalance = roundHalf(runningBalance - Number(request.days || 0));
    rows.push({
      no: index + 1,
      from: formatDate(request.startDate),
      to: formatDate(request.endDate),
      note: `${request.type}${request.customType ? ` - ${request.customType}` : ""}`,
      special: isAnnual ? "" : request.days,
      used: isAnnual ? request.days : "",
      balance: runningBalance,
      hangus: request.debtDays > 0 ? request.debtDays : ""
    });
  });

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>No</th>
            <th>Dari Tanggal</th>
            <th>Sampai Tanggal</th>
            <th>Keterangan</th>
            <th>Cuti Khusus</th>
            <th>Jumlah Cuti Diambil</th>
            <th>Sisa Saldo Cuti</th>
            <th>Hutang/Hangus</th>
            <th>Paraf</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (row) => `
            <tr>
              <td>${row.no}</td>
              <td>${row.from}</td>
              <td>${row.to}</td>
              <td>${escapeHTML(row.note)}</td>
              <td>${row.special ? `${row.special} HK` : ""}</td>
              <td>${row.used ? `${row.used} HK` : ""}</td>
              <td>${row.balance} HK</td>
              <td>${row.hangus ? `${row.hangus} HK` : ""}</td>
              <td>Kary / HRD</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderEmployeesView() {
  const supervisors = state.employees.filter((item) => item.role === "supervisor");
  return `
    ${renderTopbar("Data Karyawan", "Kelola data dasar karyawan, jabatan, divisi, lokasi kerja, dan saldo cuti.")}
    <section class="grid-2">
      <div class="form-card">
        <h3>Tambah Karyawan</h3>
        <form id="employeeForm">
          <div class="form-grid">
            <div class="field">
              <label for="empName">Nama</label>
              <input id="empName" name="name" required />
            </div>
            <div class="field">
              <label for="empNik">NIK</label>
              <input id="empNik" name="nik" required />
            </div>
            <div class="field">
              <label for="empPosition">Jabatan</label>
              <input id="empPosition" name="position" required />
            </div>
            <div class="field">
              <label for="empDivision">Divisi/Dept</label>
              <input id="empDivision" name="division" required />
            </div>
            <div class="field">
              <label for="empLocation">Lokasi Kerja</label>
              <input id="empLocation" name="location" required />
            </div>
            <div class="field">
              <label for="empRole">Role</label>
              <select id="empRole" name="role">
                <option value="employee">Karyawan</option>
                <option value="supervisor">Atasan</option>
                <option value="hrd">HRD</option>
              </select>
            </div>
            <div class="field">
              <label for="empSupervisor">Atasan Langsung</label>
              <select id="empSupervisor" name="supervisorId">
                <option value="">- Tidak ada -</option>
                ${supervisors
                  .map((item) => `<option value="${item.id}">${escapeHTML(item.name)}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label for="empPhone">No. Telp</label>
              <input id="empPhone" name="phone" />
            </div>
            <div class="field">
              <label for="empCarry">Sisa Periode Lalu</label>
              <input id="empCarry" name="carryOver" type="number" step="0.5" value="0" />
            </div>
            <div class="field">
              <label for="empQuota">Saldo Tahun Ini</label>
              <input id="empQuota" name="annualQuota" type="number" step="0.5" value="12" />
            </div>
            <div class="field">
              <label for="empUsername">Username</label>
              <input id="empUsername" name="username" required />
            </div>
            <div class="field">
              <label for="empPassword">Password</label>
              <input id="empPassword" name="password" value="123456" required />
            </div>
          </div>
          <div class="actions">
            <button class="button" type="submit">Simpan Karyawan</button>
          </div>
        </form>
      </div>
      <div class="table-card">
        <h3>Daftar Karyawan</h3>
        ${renderEmployeesTable()}
      </div>
    </section>
  `;
}

function renderEmployeesTable() {
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nama</th>
            <th>Jabatan</th>
            <th>Divisi</th>
            <th>Atasan</th>
            <th>Sisa Cuti</th>
          </tr>
        </thead>
        <tbody>
          ${state.employees
            .map(
              (employee) => `
            <tr>
              <td><strong>${escapeHTML(employee.name)}</strong><div class="muted">${escapeHTML(employee.nik)}</div></td>
              <td>${escapeHTML(employee.position)}<div><span class="role-pill">${roleLabels[employee.role]}</span></div></td>
              <td>${escapeHTML(employee.division)}<div class="muted">${escapeHTML(employee.location)}</div></td>
              <td>${escapeHTML(getSupervisorName(employee.supervisorId))}</td>
              <td><strong>${getBalance(employee.id)} HK</strong></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderReportsView() {
  const requests = getFilteredReportRequests();
  return `
    ${renderTopbar(
      "Laporan Cuti",
      "Rekap pengajuan cuti berdasarkan status dan bulan untuk kebutuhan administrasi HRD.",
      `<button class="button secondary" data-action="download-report">Download Laporan PDF</button>`
    )}
    <section class="table-card">
      <div class="toolbar">
        <div class="filters">
          <label for="reportStatus"><strong>Status</strong></label>
          <select id="reportStatus">
            <option value="all" ${reportFilters.status === "all" ? "selected" : ""}>Semua Status</option>
            ${Object.entries(statusLabels)
              .map(
                ([key, label]) =>
                  `<option value="${key}" ${reportFilters.status === key ? "selected" : ""}>${label}</option>`
              )
              .join("")}
          </select>
          <label for="reportMonth"><strong>Bulan</strong></label>
          <select id="reportMonth">
            <option value="all" ${reportFilters.month === "all" ? "selected" : ""}>Semua Bulan</option>
            ${Array.from({ length: 12 }, (_, index) => {
              const value = String(index + 1).padStart(2, "0");
              const label = new Date(2026, index, 1).toLocaleDateString("id-ID", { month: "long" });
              return `<option value="${value}" ${reportFilters.month === value ? "selected" : ""}>${label}</option>`;
            }).join("")}
          </select>
        </div>
      </div>
      ${renderRequestTable(requests, { hideDownload: true })}
    </section>
  `;
}

function getFilteredReportRequests() {
  return getVisibleRequests()
    .filter((request) => reportFilters.status === "all" || request.status === reportFilters.status)
    .filter((request) => reportFilters.month === "all" || request.startDate.slice(5, 7) === reportFilters.month)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function renderRequestTable(requests, options = {}) {
  if (!requests.length) {
    return `<div class="empty">Belum ada data pengajuan cuti.</div>`;
  }

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>No</th>
            <th>Karyawan</th>
            <th>Jenis</th>
            <th>Periode</th>
            <th>Jumlah</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${requests
            .map((request, index) => {
              const employee = getEmployee(request.employeeId);
              return `
                <tr>
                  <td>${index + 1}</td>
                  <td><strong>${escapeHTML(employee?.name || "-")}</strong><div class="muted">${escapeHTML(employee?.division || "-")}</div></td>
                  <td>${escapeHTML(request.type)}<div class="muted">${escapeHTML(request.customType || "-")}</div></td>
                  <td>${requestPeriod(request)}<div class="muted">Masuk: ${formatDate(request.returnDate)}</div></td>
                  <td>${request.days} HK${request.debtDays > 0 ? `<div class="muted">Hutang: ${request.debtDays} HK</div>` : ""}</td>
                  <td><span class="status-pill ${request.status}">${statusLabels[request.status]}</span></td>
                  <td>
                    <div class="table-actions">
                      <button class="button small secondary" data-action="view-request" data-id="${request.id}">Detail</button>
                      ${options.hideDownload ? "" : `<button class="button small ghost" data-action="download-request-pdf" data-id="${request.id}">PDF</button>`}
                      ${options.approval ? renderApprovalButtons(request) : ""}
                    </div>
                  </td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderApprovalButtons(request) {
  const user = getSessionUser();
  if (user.role === "supervisor") {
    return `
      <button class="button small" data-action="approve-supervisor" data-id="${request.id}">Setujui</button>
      <button class="button small danger" data-action="reject-request" data-id="${request.id}">Tolak</button>
    `;
  }
  if (user.role === "hrd") {
    return `
      <button class="button small" data-action="verify-hrd" data-id="${request.id}">Verifikasi</button>
      <button class="button small danger" data-action="reject-request" data-id="${request.id}">Tolak</button>
    `;
  }
  return "";
}

function renderDetailModal(requestId) {
  const request = state.requests.find((item) => item.id === requestId);
  if (!request) return "";
  const employee = getEmployee(request.employeeId);
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="detailTitle">
        <div class="topbar">
          <div>
            <h2 id="detailTitle">Detail Pengajuan</h2>
            <p class="muted">${escapeHTML(request.id)}</p>
          </div>
          <button class="button secondary" data-action="close-modal">Tutup</button>
        </div>
        <div class="detail-grid">
          <div class="detail-item"><span>Nama</span><strong>${escapeHTML(employee?.name || "-")}</strong></div>
          <div class="detail-item"><span>NIK</span><strong>${escapeHTML(employee?.nik || "-")}</strong></div>
          <div class="detail-item"><span>Jabatan</span><strong>${escapeHTML(employee?.position || "-")}</strong></div>
          <div class="detail-item"><span>Divisi</span><strong>${escapeHTML(employee?.division || "-")}</strong></div>
          <div class="detail-item"><span>Jenis Cuti</span><strong>${escapeHTML(request.type)}</strong></div>
          <div class="detail-item"><span>Keterangan</span><strong>${escapeHTML(request.customType || "-")}</strong></div>
          <div class="detail-item"><span>Periode Cuti</span><strong>${requestPeriod(request)}</strong></div>
          <div class="detail-item"><span>Jumlah</span><strong>${request.days} HK</strong></div>
          <div class="detail-item"><span>Masuk Kembali</span><strong>${formatDateLong(request.returnDate)}</strong></div>
          <div class="detail-item"><span>No. Telp</span><strong>${escapeHTML(request.phone)}</strong></div>
          <div class="detail-item"><span>Pelimpahan Tugas</span><strong>${escapeHTML(request.handoverTo)}</strong></div>
          <div class="detail-item"><span>Status</span><strong>${statusLabels[request.status]}</strong></div>
          <div class="detail-item span-2"><span>Catatan Pelimpahan</span><strong>${escapeHTML(request.handoverNote || "-")}</strong></div>
          <div class="detail-item span-2"><span>Alasan</span><strong>${escapeHTML(request.reason || "-")}</strong></div>
          <div class="detail-item"><span>Disetujui Atasan</span><strong>${escapeHTML(getSupervisorName(request.supervisorBy))}</strong><div class="muted">${formatDateTime(request.supervisorAt)}</div></div>
          <div class="detail-item"><span>Diterima HRD</span><strong>${escapeHTML(getSupervisorName(request.hrdBy))}</strong><div class="muted">${formatDateTime(request.hrdAt)}</div></div>
          <div class="detail-item span-2"><span>Catatan</span><strong>${escapeHTML(request.notes || "-")}</strong></div>
        </div>
        <div class="actions">
          <button class="button ghost" data-action="download-request-pdf" data-id="${request.id}">Download Formulir PDF</button>
        </div>
      </div>
    </div>
  `;
}

function bindAppEvents() {
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      currentView = button.dataset.view;
      showRequestForm = false;
      detailRequestId = null;
      render();
      scrollPageTop();
    });
  });

  document.querySelectorAll("[data-action]").forEach((element) => {
    element.addEventListener("click", (event) => {
      const action = element.dataset.action;
      if (action === "close-modal" && event.target !== element) return;
      handleAction(action, element.dataset.id);
    });
  });

  const requestForm = document.getElementById("requestForm");
  if (requestForm) {
    requestForm.addEventListener("submit", handleRequestSubmit);
    ["startDate", "endDate"].forEach((id) => {
      requestForm.elements[id].addEventListener("input", updateRequestDays);
      requestForm.elements[id].addEventListener("change", updateRequestDays);
    });
  }

  const employeeForm = document.getElementById("employeeForm");
  if (employeeForm) {
    employeeForm.addEventListener("submit", handleEmployeeSubmit);
    employeeForm.elements.name.addEventListener("input", () => {
      const username = employeeForm.elements.name.value
        .toLowerCase()
        .trim()
        .split(/\s+/)[0]
        ?.replace(/[^a-z0-9]/g, "");
      if (username && !employeeForm.elements.username.dataset.touched) {
        employeeForm.elements.username.value = username;
      }
    });
    employeeForm.elements.username.addEventListener("input", () => {
      employeeForm.elements.username.dataset.touched = "true";
    });
  }

  const controlEmployee = document.getElementById("controlEmployee");
  if (controlEmployee) {
    controlEmployee.addEventListener("change", () => {
      selectedControlEmployeeId = controlEmployee.value;
      render();
    });
  }

  const reportStatus = document.getElementById("reportStatus");
  if (reportStatus) {
    reportStatus.addEventListener("change", () => {
      reportFilters.status = reportStatus.value;
      render();
    });
  }

  const reportMonth = document.getElementById("reportMonth");
  if (reportMonth) {
    reportMonth.addEventListener("change", () => {
      reportFilters.month = reportMonth.value;
      render();
    });
  }
}

function handleAction(action, id) {
  if (action === "logout") {
    state.session = null;
    saveState();
    render();
    scrollPageTop();
    return;
  }
  if (action === "reset-data") {
    resetData();
    return;
  }
  if (action === "toggle-request-form") {
    showRequestForm = !showRequestForm;
    render();
    return;
  }
  if (action === "view-request") {
    detailRequestId = id;
    render();
    return;
  }
  if (action === "close-modal") {
    detailRequestId = null;
    render();
    return;
  }
  if (action === "approve-supervisor") {
    approveBySupervisor(id);
    return;
  }
  if (action === "verify-hrd") {
    verifyByHrd(id);
    return;
  }
  if (action === "reject-request") {
    rejectRequest(id);
    return;
  }
  if (action === "download-request-pdf") {
    downloadRequestPdf(id).catch(handlePdfError);
    return;
  }
  if (action === "download-control-pdf") {
    downloadControlPdf().catch(handlePdfError);
    return;
  }
  if (action === "download-report") {
    downloadReport().catch(handlePdfError);
  }
}

function updateRequestDays() {
  const form = document.getElementById("requestForm");
  const startDate = form.elements.startDate.value;
  const endDate = form.elements.endDate.value;
  const days = calculateWorkdays(startDate, endDate);
  if (days > 0) {
    form.elements.days.value = days;
    form.elements.returnDate.value = nextWorkday(endDate);
  }
}

function handleRequestSubmit(event) {
  event.preventDefault();
  const user = getSessionUser();
  const form = new FormData(event.currentTarget);
  const startDate = String(form.get("startDate"));
  const endDate = String(form.get("endDate"));
  const days = roundHalf(Number(form.get("days")));
  if (!startDate || !endDate || new Date(endDate) < new Date(startDate)) {
    showToast("Tanggal cuti belum benar.");
    return;
  }
  if (days <= 0) {
    showToast("Jumlah cuti harus lebih dari 0 HK.");
    return;
  }

  const type = String(form.get("type"));
  const currentBalance = getBalance(user.employeeId);
  const debtDays = affectsBalance(type) ? Math.max(0, roundHalf(days - currentBalance)) : 0;

  state.requests.push({
    id: newRequestId(),
    employeeId: user.employeeId,
    type,
    customType: String(form.get("customType")).trim(),
    startDate,
    endDate,
    returnDate: String(form.get("returnDate")),
    days,
    debtDays,
    handoverTo: String(form.get("handoverTo")).trim(),
    handoverNote: String(form.get("handoverNote")).trim(),
    phone: String(form.get("phone")).trim(),
    reason: String(form.get("reason")).trim(),
    status: "pending_supervisor",
    createdAt: new Date().toISOString(),
    supervisorBy: "",
    supervisorAt: "",
    hrdBy: "",
    hrdAt: "",
    notes: debtDays > 0 ? `Melebihi saldo cuti ${debtDays} HK` : ""
  });
  saveState();
  showRequestForm = false;
  showToast("Pengajuan cuti berhasil dikirim ke atasan.");
  render();
}

function handleEmployeeSubmit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const username = String(form.get("username")).trim().toLowerCase();
  if (state.accounts.some((item) => item.username.toLowerCase() === username)) {
    showToast("Username sudah digunakan.");
    return;
  }

  const id = `EMP${String(state.employees.length + 1).padStart(3, "0")}`;
  const employee = {
    id,
    nik: String(form.get("nik")).trim(),
    name: String(form.get("name")).trim(),
    role: String(form.get("role")),
    position: String(form.get("position")).trim(),
    division: String(form.get("division")).trim(),
    location: String(form.get("location")).trim(),
    supervisorId: String(form.get("supervisorId")),
    carryOver: Number(form.get("carryOver") || 0),
    annualQuota: Number(form.get("annualQuota") || 0),
    phone: String(form.get("phone")).trim()
  };
  state.employees.push(employee);
  state.accounts.push({
    username,
    password: String(form.get("password")).trim(),
    role: employee.role,
    employeeId: id
  });
  saveState();
  showToast("Data karyawan dan akun login berhasil dibuat.");
  render();
}

function approveBySupervisor(id) {
  const user = getSessionUser();
  const request = state.requests.find((item) => item.id === id);
  if (!request) return;
  request.status = "supervisor_approved";
  request.supervisorBy = user.employeeId;
  request.supervisorAt = new Date().toISOString();
  request.notes = "Disetujui atasan langsung";
  saveState();
  showToast("Pengajuan disetujui dan dikirim ke HRD.");
  render();
}

function verifyByHrd(id) {
  const user = getSessionUser();
  const request = state.requests.find((item) => item.id === id);
  if (!request) return;
  request.status = "hrd_verified";
  request.hrdBy = user.employeeId;
  request.hrdAt = new Date().toISOString();
  request.notes = "Diverifikasi dan dicatat HRD";
  saveState();
  showToast("Pengajuan sudah diverifikasi HRD dan masuk kartu kontrol.");
  render();
}

function rejectRequest(id) {
  const user = getSessionUser();
  const request = state.requests.find((item) => item.id === id);
  if (!request) return;
  const reason = window.prompt("Tuliskan alasan penolakan:", "Belum memenuhi ketentuan pengajuan cuti");
  if (reason === null) return;
  request.status = "rejected";
  request.notes = reason.trim() || "Ditolak";
  if (user.role === "supervisor") {
    request.supervisorBy = user.employeeId;
    request.supervisorAt = new Date().toISOString();
  }
  if (user.role === "hrd") {
    request.hrdBy = user.employeeId;
    request.hrdAt = new Date().toISOString();
  }
  saveState();
  showToast("Pengajuan ditolak.");
  render();
}

async function downloadRequestPdf(id) {
  const request = state.requests.find((item) => item.id === id);
  if (!request) return;
  detailRequestId = null;
  const employee = getEmployee(request.employeeId);
  const supervisor = getEmployee(request.supervisorBy) || getEmployee(employee?.supervisorId);
  const hrd = getEmployee(request.hrdBy);
  const pdf = createPdfBuilder({ logo: await loadPdfLogo() });

  pdf.addHeader("FORMULIR PENGAJUAN CUTI", "F-1");
  pdf.addParagraph("Alur dokumen: Isi form - HRD Perusahaan - Atasan setuju - HRD File - Cuti dilaksanakan", {
    size: 9.5,
    lineHeight: 13
  });
  pdf.addGap(6);
  pdf.addSectionTitle("Data Karyawan");
  pdf.addKeyValueTable([
    ["Nama", employee?.name || "-", "NIK", employee?.nik || "-"],
    ["Jabatan", employee?.position || "-", "Divisi/Dept", employee?.division || "-"],
    ["Lokasi Kerja", employee?.location || "-", "No. Telp", request.phone || "-"]
  ], { labelWidth: 96 });
  pdf.addSectionTitle("Detail Pengajuan");
  pdf.addKeyValueTable([
    ["Jenis Cuti", request.type, "Keterangan", request.customType || "-"],
    ["Dari Tanggal", formatDateLong(request.startDate), "Sampai Tanggal", formatDateLong(request.endDate)],
    ["Jumlah Cuti", `${request.days} HK`, "Masuk Kembali", formatDateLong(request.returnDate)],
    ["Hutang Cuti", `${request.debtDays || 0} HK`, "Status", statusLabels[request.status]]
  ], { labelWidth: 100 });
  pdf.addSectionTitle("Pelimpahan dan Alasan");
  pdf.addTable(
    [],
    [
      ["Pelimpahan tugas", request.handoverTo || "-"],
      ["Catatan pelimpahan", request.handoverNote || "-"],
      ["Alasan", request.reason || "-"]
    ],
    [132, 375],
    { header: false, size: 9.4, lineHeight: 12.2, rowGap: 12 }
  );
  pdf.addSectionTitle("Catatan Personalia");
  pdf.addKeyValueTable([
    ["Sisa cuti periode", `${employee?.carryOver || 0} HK`, "Cuti kali ini", `${request.days} HK`],
    ["Saldo cuti", `${getBalance(request.employeeId)} HK`, "Keterangan", request.notes || "-"]
  ], { labelWidth: 108, rowGap: 12 });
  pdf.addSectionTitle("Persetujuan");
  pdf.addSignatureRow([
    ["Diajukan oleh", employee?.name || "-", "Karyawan"],
    ["Disetujui oleh", supervisor?.name || "-", "Atasan Langsung"],
    ["Diterima oleh", hrd?.name || "-", "HRD"]
  ]);

  downloadPdf(pdf.build(), safeFileName(`formulir-cuti-${employee?.name || "karyawan"}-${request.id}.pdf`));
  showToast("Formulir cuti berhasil diunduh sebagai PDF.");
  render();
}

async function downloadControlPdf() {
  const employee = getEmployee(selectedControlEmployeeId);
  if (!employee) return;
  const pdf = createPdfBuilder({ logo: await loadPdfLogo(), orientation: "landscape" });
  const rows = getControlPdfRows(employee);

  pdf.addHeader("KARTU KONTROL CUTI", "F-2");
  pdf.addKeyValueTable(
    [
      ["Nama", employee.name, "Jabatan", employee.position],
      ["Divisi/Dept", employee.division, "Lokasi Kerja", employee.location],
      ["Total Hak Cuti", `${initialBalance(employee)} HK`, "Sisa Saldo", `${getBalance(employee.id)} HK`]
    ],
    { widths: [88, 220, 88, 220] }
  );
  pdf.addSectionTitle("Riwayat Kartu Kontrol");
  pdf.addTable(
    ["No", "Dari", "Sampai", "Keterangan", "Cuti Khusus", "Diambil", "Sisa Saldo", "Hutang"],
    rows,
    [34, 78, 78, 210, 76, 66, 76, 66]
  );

  downloadPdf(pdf.build(), safeFileName(`kartu-kontrol-cuti-${employee.name}.pdf`));
  showToast("Kartu kontrol cuti berhasil diunduh sebagai PDF.");
}

async function downloadReport() {
  const requests = getFilteredReportRequests();
  const pdf = createPdfBuilder({ logo: await loadPdfLogo(), orientation: "landscape" });

  pdf.addHeader("LAPORAN CUTI KARYAWAN", String(new Date().getFullYear()));
  pdf.addParagraph(`Status: ${reportFilters.status === "all" ? "Semua Status" : statusLabels[reportFilters.status]}`);
  pdf.addParagraph(`Bulan: ${getReportMonthLabel()}`);
  pdf.addGap(8);
  pdf.addTable(
    ["No", "Nama", "Divisi", "Jenis", "Periode", "Jumlah", "Status", "Catatan"],
    requests.map((request, index) => {
      const employee = getEmployee(request.employeeId);
      return [
        index + 1,
        employee?.name || "-",
        employee?.division || "-",
        request.type,
        `${formatDate(request.startDate)} - ${formatDate(request.endDate)}`,
        `${request.days} HK`,
        statusLabels[request.status],
        request.notes || "-"
      ];
    }),
    [34, 102, 88, 96, 122, 56, 88, 171]
  );

  downloadPdf(pdf.build(), getReportFileName());
  showToast("Laporan cuti berhasil diunduh sebagai PDF.");
}

function getReportFileName() {
  const statusName =
    reportFilters.status === "all" ? "semua-status" : statusLabels[reportFilters.status];
  const monthName =
    reportFilters.month === "all"
      ? "semua-bulan"
      : new Date(2026, Number(reportFilters.month) - 1, 1).toLocaleDateString("id-ID", {
          month: "long"
        });
  const clean = `${statusName}-${monthName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `laporan-cuti-pt-snp-indonesia-${clean}-${new Date().getFullYear()}.pdf`;
}

function getReportMonthLabel() {
  if (reportFilters.month === "all") return "Semua Bulan";
  return new Date(2026, Number(reportFilters.month) - 1, 1).toLocaleDateString("id-ID", {
    month: "long"
  });
}

function getControlPdfRows(employee) {
  const year = new Date().getFullYear();
  let runningBalance = initialBalance(employee);
  const rows = [
    ["", "", "", `Sisa Saldo Cuti Th ${year - 1}`, "", "", `${employee.carryOver} HK`, ""],
    ["", "", "", `Saldo Cuti Th ${year}`, "", "", `${employee.annualQuota} HK`, ""],
    ["", "", "", "Total Cuti", "", "", `${initialBalance(employee)} HK`, ""]
  ];

  getVerifiedRequests(employee.id).forEach((request, index) => {
    const isAnnual = affectsBalance(request.type);
    if (isAnnual) runningBalance = roundHalf(runningBalance - Number(request.days || 0));
    rows.push([
      index + 1,
      formatDate(request.startDate),
      formatDate(request.endDate),
      `${request.type}${request.customType ? ` - ${request.customType}` : ""}`,
      isAnnual ? "" : `${request.days} HK`,
      isAnnual ? `${request.days} HK` : "",
      `${runningBalance} HK`,
      request.debtDays > 0 ? `${request.debtDays} HK` : ""
    ]);
  });

  return rows;
}

function handlePdfError() {
  showToast("PDF belum bisa diunduh. Coba ulangi sebentar lagi.");
}

async function loadPdfLogo() {
  if (!pdfLogoPromise) {
    const logoPath = "assets/logo-snp-cropped.jpg";
    pdfLogoPromise = fetch(logoPath)
      .then((response) => {
        if (!response.ok) throw new Error("Logo tidak ditemukan");
        return response.arrayBuffer();
      })
      .then(async (buffer) => {
        const bytes = new Uint8Array(buffer);
        const size = await loadImageSize(logoPath).catch(() => readJpegSize(bytes));
        return {
          bytes,
          widthPx: size.width,
          heightPx: size.height
        };
      })
      .catch(() => null);
  }
  return pdfLogoPromise;
}

function loadImageSize(src) {
  return new Promise((resolve, reject) => {
    if (typeof Image === "undefined") {
      reject(new Error("Image API tidak tersedia"));
      return;
    }
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = reject;
    image.src = src;
  });
}

function readJpegSize(bytes) {
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset];
    offset += 1;
    const markerHasLength = marker !== 0xd8 && marker !== 0xd9 && marker !== 0x01 && (marker < 0xd0 || marker > 0xd7);
    if (!markerHasLength) {
      continue;
    }
    if (offset + 1 >= bytes.length) break;
    const length = bytes[offset] * 256 + bytes[offset + 1];
    if (length < 2) break;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb].includes(marker)) {
      return {
        height: bytes[offset + 3] * 256 + bytes[offset + 4],
        width: bytes[offset + 5] * 256 + bytes[offset + 6]
      };
    }
    offset += length;
  }
  return { width: 320, height: 120 };
}

function safeFileName(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function downloadPdf(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createPdfBuilder({ logo = null, orientation = "portrait" } = {}) {
  const isLandscape = orientation === "landscape";
  const pageWidth = isLandscape ? 841.89 : 595.28;
  const pageHeight = isLandscape ? 595.28 : 841.89;
  const margin = isLandscape ? 36 : 44;
  const maxWidth = pageWidth - margin * 2;
  const pages = [];
  const images = [];
  const headerLogo = registerJpegImage(logo);
  let currentPage;
  let y;

  function addPage() {
    currentPage = { commands: [] };
    pages.push(currentPage);
    y = pageHeight - margin;
  }

  function command(value) {
    currentPage.commands.push(value);
  }

  function ensureSpace(height) {
    if (y - height < margin) addPage();
  }

  function normalizePdfText(value) {
    return String(value ?? "")
      .replaceAll("–", "-")
      .replaceAll("—", "-")
      .replace(/[^\x20-\x7E]/g, " ");
  }

  function escapePdfText(value) {
    return normalizePdfText(value)
      .replaceAll("\\", "\\\\")
      .replaceAll("(", "\\(")
      .replaceAll(")", "\\)");
  }

  function textWidth(value, size) {
    return normalizePdfText(value).length * size * 0.5;
  }

  function wrapText(value, width, size) {
    const words = normalizePdfText(value).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    words.forEach((word) => {
      while (textWidth(word, size) > width && word.length > 1) {
        const sliceLength = Math.max(1, Math.floor(width / (size * 0.5)) - 1);
        const part = word.slice(0, sliceLength);
        if (line) {
          lines.push(line);
          line = "";
        }
        lines.push(part);
        word = word.slice(sliceLength);
      }
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size) <= width || !line) {
        line = next;
      } else {
        lines.push(line);
        line = word;
      }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  function setFill(rgb) {
    command(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
  }

  function setStroke(rgb) {
    command(`${rgb[0]} ${rgb[1]} ${rgb[2]} RG`);
  }

  function rect(x, topY, width, height, fill, stroke) {
    if (fill) {
      setFill(fill);
      command(`${x} ${topY - height} ${width} ${height} re f`);
    }
    if (stroke) {
      setStroke(stroke);
      command(`0.6 w ${x} ${topY - height} ${width} ${height} re S`);
    }
  }

  function registerJpegImage(image) {
    if (!image?.bytes?.length) return null;
    const pdfImage = {
      name: `Im${images.length + 1}`,
      bytes: image.bytes,
      widthPx: image.widthPx || 320,
      heightPx: image.heightPx || 120
    };
    images.push(pdfImage);
    return pdfImage;
  }

  function drawImageFit(image, x, topY, boxWidth, boxHeight) {
    const scale = Math.min(boxWidth / image.widthPx, boxHeight / image.heightPx);
    const width = image.widthPx * scale;
    const height = image.heightPx * scale;
    const imageX = x + (boxWidth - width) / 2;
    const imageY = topY - (boxHeight - height) / 2 - height;
    command(`q ${width} 0 0 ${height} ${imageX} ${imageY} cm /${image.name} Do Q`);
  }

  function text(value, x, textY, { size = 10, bold = false, color = [0.04, 0.13, 0.25] } = {}) {
    setFill(color);
    command(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${textY} Td (${escapePdfText(value)}) Tj ET`);
  }

  function centeredText(value, centerX, textY, options = {}) {
    const size = options.size || 10;
    text(value, centerX - textWidth(value, size) / 2, textY, options);
  }

  function addHeader(title, code) {
    ensureSpace(108);
    rect(margin, y, maxWidth, 82, [0.965, 0.985, 1], [0.69, 0.81, 0.96]);
    rect(margin + 16, y - 14, 96, 46, [1, 1, 1], [0.69, 0.81, 0.96]);
    if (headerLogo) {
      drawImageFit(headerLogo, margin + 24, y - 20, 80, 34);
    } else {
      centeredText("SNP", margin + 64, y - 42, { size: 18, bold: true, color: [0.08, 0.31, 0.8] });
    }
    text("PT SNP Indonesia", margin + 132, y - 26, { size: 10.5, bold: true });
    text("Sistem Informasi Cuti Karyawan", margin + 132, y - 40, { size: 8, color: [0.38, 0.45, 0.56] });
    if (code) {
      rect(pageWidth - margin - 58, y - 18, 58, 30, [1, 1, 1], [0.74, 0.84, 0.96]);
      centeredText(code, pageWidth - margin - 29, y - 37, { size: 9, bold: true });
    }
    centeredText(title, pageWidth / 2, y - 66, { size: 15, bold: true });
    y -= 94;
    setStroke([0.18, 0.49, 0.95]);
    command(`1.2 w ${margin} ${y} m ${pageWidth - margin} ${y} l S`);
    y -= 16;
  }

  function addGap(value) {
    y -= value;
  }

  function addParagraph(value, { size = 10, lineHeight = 14 } = {}) {
    const lines = wrapText(value, maxWidth, size);
    lines.forEach((line) => {
      ensureSpace(lineHeight);
      text(line, margin, y, { size });
      y -= lineHeight;
    });
  }

  function addSectionTitle(value) {
    ensureSpace(30);
    y -= 6;
    rect(margin, y, maxWidth, 18, [0.92, 0.96, 1], [0.78, 0.87, 0.98]);
    text(value, margin + 8, y - 13, { size: 10.5, bold: true, color: [0.05, 0.26, 0.68] });
    y -= 24;
  }

  function addKeyValueTable(rows, options = {}) {
    const labelWidth = options.labelWidth || 90;
    const valueWidth = (maxWidth - labelWidth * 2) / 2;
    const widths = options.widths || [labelWidth, valueWidth, labelWidth, valueWidth];
    addTable([], rows, widths, {
      header: false,
      size: options.size || 9.2,
      lineHeight: options.lineHeight || 12,
      rowGap: options.rowGap || 11
    });
  }

  function addTable(headers, rows, widths, options = {}) {
    const hasHeader = options.header !== false && headers.length;
    const size = options.size || 8.5;
    const lineHeight = options.lineHeight || 12;
    const rowGap = options.rowGap || 10;
    const rawTableWidth = widths.reduce((total, width) => total + width, 0);
    const scale = rawTableWidth > maxWidth ? maxWidth / rawTableWidth : 1;
    const tableWidths = widths.map((width) => width * scale);
    const tableWidth = tableWidths.reduce((total, width) => total + width, 0);
    const startX = margin;
    const cellPadding = options.cellPadding || 8;

    function drawRow(cells, { header = false, shade = false } = {}) {
      const wrapped = cells.map((cell, index) =>
        wrapText(cell, Math.max(18, tableWidths[index] - cellPadding * 2), size)
      );
      const height = Math.max(
        header ? 26 : 27,
        Math.max(...wrapped.map((lines) => lines.length)) * lineHeight + rowGap
      );
      ensureSpace(height + 2);
      if (header) rect(startX, y, tableWidth, height, [0.9, 0.95, 1], [0.78, 0.86, 0.96]);
      else if (shade) rect(startX, y, tableWidth, height, [0.98, 0.99, 1], [0.84, 0.9, 0.97]);
      else rect(startX, y, tableWidth, height, null, [0.84, 0.9, 0.97]);

      setStroke([0.84, 0.9, 0.97]);
      let borderX = startX;
      tableWidths.slice(0, -1).forEach((width) => {
        borderX += width;
        command(`0.4 w ${borderX} ${y} m ${borderX} ${y - height} l S`);
      });

      let x = startX;
      cells.forEach((cell, index) => {
        const lines = wrapped[index];
        lines.forEach((line, lineIndex) => {
          text(line, x + cellPadding, y - 17 - lineIndex * lineHeight, {
            size,
            bold: header || (index % 2 === 0 && options.header === false),
            color: header ? [0.28, 0.38, 0.52] : [0.04, 0.13, 0.25]
          });
        });
        x += tableWidths[index];
      });
      y -= height;
    }

    if (hasHeader) drawRow(headers, { header: true });
    rows.forEach((row, index) => drawRow(row, { shade: index % 2 === 1 }));
    y -= 6;
  }

  function addSignatureRow(items) {
    const width = maxWidth / items.length;
    const height = 88;
    ensureSpace(height + 14);
    items.forEach((item, index) => {
      const x = margin + width * index;
      rect(x, y, width, height, [1, 1, 1], [0.75, 0.84, 0.94]);
      centeredText(item[0], x + width / 2, y - 18, { size: 9, bold: true });
      setStroke([0.86, 0.9, 0.96]);
      command(`0.5 w ${x + 24} ${y - 56} m ${x + width - 24} ${y - 56} l S`);
      centeredText(item[1], x + width / 2, y - 70, { size: 10, bold: true });
      centeredText(item[2], x + width / 2, y - 82, { size: 8, color: [0.38, 0.45, 0.56] });
    });
    y -= height + 12;
  }

  function bytesToHex(bytes) {
    let hex = "";
    bytes.forEach((byte) => {
      hex += byte.toString(16).padStart(2, "0");
    });
    return hex;
  }

  function build() {
    const objects = [];
    function addObject(value) {
      objects.push(value);
      return objects.length;
    }

    const catalogId = addObject("");
    const pagesId = addObject("");
    const fontId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    const boldFontId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
    const imageIds = images.map((image) => {
      const stream = `${bytesToHex(image.bytes)}>`;
      return addObject(
        `<< /Type /XObject /Subtype /Image /Width ${image.widthPx} /Height ${image.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${stream.length} >>\nstream\n${stream}\nendstream`
      );
    });
    const imageResources = imageIds.length
      ? ` /XObject << ${images.map((image, index) => `/${image.name} ${imageIds[index]} 0 R`).join(" ")} >>`
      : "";
    const pageRefs = [];

    pages.forEach((page) => {
      const stream = page.commands.join("\n");
      const contentId = addObject(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pageId = addObject(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldFontId} 0 R >>${imageResources} >> /Contents ${contentId} 0 R >>`
      );
      pageRefs.push(`${pageId} 0 R`);
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageRefs.join(" ")}] /Count ${pages.length} >>`;

    let output = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(output.length);
      output += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });
    const xrefOffset = output.length;
    output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let index = 1; index < offsets.length; index += 1) {
      output += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
    }
    output += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return new Blob([output], { type: "application/pdf" });
  }

  addPage();

  return {
    addGap,
    addHeader,
    addKeyValueTable,
    addParagraph,
    addSectionTitle,
    addSignatureRow,
    addTable,
    build
  };
}

render();
