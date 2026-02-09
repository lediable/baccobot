// ==================== APP STATE ====================
let currentPage = 'dashboard';
let bookingState = { step: 1, service: null, date: null, slot: null };

// ==================== INIT ====================
document.addEventListener('DOMContentLoaded', () => {
  const user = api.getUser();
  if (!user || !api.token) {
    showAuth();
  } else {
    showApp();
  }
});

// ==================== TOAST ====================
function showToast(message, type = 'success') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ==================== AUTH ====================
function showAuth() {
  document.getElementById('app').classList.add('hidden');
  document.getElementById('auth').classList.remove('hidden');
  renderLoginForm();
}

function renderLoginForm() {
  document.getElementById('auth').innerHTML = `
    <div class="auth-container">
      <div class="auth-card">
        <div class="logo">&#127947;</div>
        <h2>FitBooking</h2>
        <p class="subtitle">Accedi al tuo account</p>
        <form id="loginForm">
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="loginEmail" required placeholder="la-tua@email.it">
          </div>
          <div class="form-group">
            <label>Password</label>
            <input type="password" id="loginPassword" required placeholder="La tua password">
          </div>
          <button type="submit" class="btn btn-primary btn-block">Accedi</button>
        </form>
        <p style="text-align:center; margin-top:16px">
          Non hai un account? <span class="link" onclick="renderRegisterForm()">Registrati</span>
        </p>
      </div>
    </div>
  `;

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true;
    btn.textContent = 'Accesso in corso...';
    try {
      await api.login(
        document.getElementById('loginEmail').value,
        document.getElementById('loginPassword').value
      );
      showApp();
      showToast('Benvenuto!');
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Accedi';
    }
  });
}

function renderRegisterForm() {
  document.getElementById('auth').innerHTML = `
    <div class="auth-container">
      <div class="auth-card">
        <div class="logo">&#127947;</div>
        <h2>Registrati</h2>
        <p class="subtitle">Crea il tuo account per prenotare</p>
        <form id="registerForm">
          <div class="form-group">
            <label>Nome completo</label>
            <input type="text" id="regName" required placeholder="Mario Rossi">
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="regEmail" required placeholder="la-tua@email.it">
          </div>
          <div class="form-group">
            <label>Telefono</label>
            <input type="tel" id="regPhone" placeholder="333 1234567">
          </div>
          <div class="form-group">
            <label>Password (min. 6 caratteri)</label>
            <input type="password" id="regPassword" required minlength="6" placeholder="Scegli una password">
          </div>
          <button type="submit" class="btn btn-primary btn-block">Registrati</button>
        </form>
        <p style="text-align:center; margin-top:16px">
          Hai gi&agrave; un account? <span class="link" onclick="renderLoginForm()">Accedi</span>
        </p>
      </div>
    </div>
  `;

  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true;
    try {
      await api.register({
        name: document.getElementById('regName').value,
        email: document.getElementById('regEmail').value,
        phone: document.getElementById('regPhone').value,
        password: document.getElementById('regPassword').value
      });
      showApp();
      showToast('Registrazione completata!');
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
    }
  });
}

// ==================== MAIN APP ====================
function showApp() {
  document.getElementById('auth').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  const user = api.getUser();
  renderSidebar(user);
  navigateTo('dashboard');
}

function renderSidebar(user) {
  const roleLabel = { admin: 'Amministratore', trainer: 'Personal Trainer', client: 'Cliente' };
  const initials = user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  let navItems = `
    <div class="nav-item" data-page="dashboard"><span class="icon">&#128200;</span> Dashboard</div>
    <div class="nav-item" data-page="booking"><span class="icon">&#128197;</span> Prenota</div>
    <div class="nav-item" data-page="my-bookings"><span class="icon">&#128203;</span> Le mie prenotazioni</div>
  `;

  if (user.role === 'trainer' || user.role === 'admin') {
    navItems += `
      <div class="section-title">Gestione</div>
      <div class="nav-item" data-page="manage-bookings"><span class="icon">&#128221;</span> Gestisci prenotazioni</div>
    `;
  }

  if (user.role === 'admin') {
    navItems += `
      <div class="nav-item" data-page="manage-services"><span class="icon">&#9881;</span> Servizi</div>
      <div class="nav-item" data-page="manage-users"><span class="icon">&#128101;</span> Utenti</div>
      <div class="nav-item" data-page="manage-trainers"><span class="icon">&#127939;</span> Trainer</div>
    `;
  }

  document.getElementById('sidebar').innerHTML = `
    <div class="sidebar-header">
      <h1>&#127947; FitBooking</h1>
      <div class="subtitle">Studio Personal Trainer</div>
    </div>
    <nav class="sidebar-nav">${navItems}</nav>
    <div class="sidebar-footer">
      <div class="user-info">
        <div class="user-avatar">${initials}</div>
        <div>
          <div class="user-name">${user.name}</div>
          <div class="user-role">${roleLabel[user.role]}</div>
        </div>
      </div>
      <button class="btn-logout" onclick="logout()">&#128682; Esci</button>
    </div>
  `;

  document.getElementById('mobileHeader').innerHTML = `
    <button class="hamburger" onclick="toggleSidebar()">&#9776;</button>
    <span>&#127947; FitBooking</span>
    <div></div>
  `;

  // Nav click handlers
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.addEventListener('click', () => {
      navigateTo(item.dataset.page);
      document.getElementById('sidebar').classList.remove('open');
    });
  });
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

function logout() {
  api.logout();
  showAuth();
  showToast('Disconnesso');
}

function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  const active = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (active) active.classList.add('active');

  const content = document.getElementById('content');
  content.innerHTML = '<div class="loading"><div class="spinner"></div> Caricamento...</div>';

  switch (page) {
    case 'dashboard': renderDashboard(); break;
    case 'booking': renderBookingPage(); break;
    case 'my-bookings': renderMyBookings(); break;
    case 'manage-bookings': renderManageBookings(); break;
    case 'manage-services': renderManageServices(); break;
    case 'manage-users': renderManageUsers(); break;
    case 'manage-trainers': renderManageTrainers(); break;
  }
}

// ==================== DASHBOARD ====================
async function renderDashboard() {
  const content = document.getElementById('content');
  const user = api.getUser();

  if (user.role === 'admin') {
    try {
      const stats = await api.getStats();
      content.innerHTML = `
        <div class="page-header"><h2>Dashboard</h2></div>
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-icon">&#128197;</div>
            <div class="stat-value">${stats.todayBookings}</div>
            <div class="stat-label">Prenotazioni oggi</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">&#128203;</div>
            <div class="stat-value">${stats.totalBookings}</div>
            <div class="stat-label">Prenotazioni attive</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">&#128101;</div>
            <div class="stat-value">${stats.totalClients}</div>
            <div class="stat-label">Clienti registrati</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">&#127939;</div>
            <div class="stat-value">${stats.totalTrainers}</div>
            <div class="stat-label">Personal Trainer</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">&#9989;</div>
            <div class="stat-value">${stats.completedBookings}</div>
            <div class="stat-label">Sessioni completate</div>
          </div>
          <div class="stat-card">
            <div class="stat-icon">&#128176;</div>
            <div class="stat-value">&euro;${stats.monthlyRevenue.toFixed(0)}</div>
            <div class="stat-label">Ricavi del mese</div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Prossime prenotazioni</h3></div>
          <div id="dashboardBookings"></div>
        </div>
      `;
      const bookings = await api.getBookings({ status: 'confirmed', date_from: new Date().toISOString().split('T')[0] });
      renderBookingsTable(bookings, 'dashboardBookings', user.role);
    } catch (err) {
      content.innerHTML = `<p>Errore: ${err.message}</p>`;
    }
  } else {
    // Client / Trainer dashboard
    content.innerHTML = `
      <div class="page-header">
        <h2>Ciao, ${user.name}!</h2>
        ${user.role === 'client' ? '<button class="btn btn-primary" onclick="navigateTo(\'booking\')">&#10133; Nuova prenotazione</button>' : ''}
      </div>
      <div class="card">
        <div class="card-header"><h3>Prossime prenotazioni</h3></div>
        <div id="dashboardBookings"></div>
      </div>
    `;
    try {
      const bookings = await api.getBookings({ status: 'confirmed', date_from: new Date().toISOString().split('T')[0] });
      renderBookingsTable(bookings, 'dashboardBookings', user.role);
    } catch (err) {
      document.getElementById('dashboardBookings').innerHTML = `<p>Errore: ${err.message}</p>`;
    }
  }
}

function renderBookingsTable(bookings, containerId, role) {
  const container = document.getElementById(containerId);
  if (bookings.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">&#128197;</div>
        <h3>Nessuna prenotazione</h3>
        <p>Non ci sono prenotazioni da mostrare</p>
      </div>
    `;
    return;
  }

  const rows = bookings.map(b => {
    const statusBadge = {
      confirmed: '<span class="badge badge-confirmed">Confermata</span>',
      cancelled: '<span class="badge badge-cancelled">Cancellata</span>',
      completed: '<span class="badge badge-completed">Completata</span>'
    };

    const personCol = role === 'client'
      ? `<td>${b.trainer_name}</td>`
      : `<td>${b.client_name || '-'}${b.client_phone ? '<br><small>' + b.client_phone + '</small>' : ''}</td>`;

    const personHeader = role === 'client' ? 'Trainer' : 'Cliente';

    let actions = '';
    if (b.status === 'confirmed') {
      actions = `<button class="btn btn-danger btn-sm" onclick="cancelBooking(${b.id})">Cancella</button>`;
      if (role === 'trainer' || role === 'admin') {
        actions += ` <button class="btn btn-success btn-sm" onclick="completeBooking(${b.id})">Completata</button>`;
      }
    }

    return `<tr>
      <td>${formatDate(b.date)}</td>
      <td>${b.start_time} - ${b.end_time}</td>
      <td>${b.service_name}</td>
      ${personCol}
      <td>${statusBadge[b.status]}</td>
      <td>${actions}</td>
    </tr>`;
  }).join('');

  const personHeader = role === 'client' ? 'Trainer' : 'Cliente';
  container.innerHTML = `
    <div class="table-container">
      <table>
        <thead><tr>
          <th>Data</th><th>Orario</th><th>Servizio</th><th>${personHeader}</th><th>Stato</th><th>Azioni</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

// ==================== BOOKING PAGE ====================
async function renderBookingPage() {
  const content = document.getElementById('content');
  bookingState = { step: 1, service: null, date: null, slot: null };

  content.innerHTML = `
    <div class="page-header"><h2>Nuova Prenotazione</h2></div>
    <div class="booking-steps">
      <div class="step active" id="step1"><span class="step-num">1</span> Servizio</div>
      <div class="step" id="step2"><span class="step-num">2</span> Data</div>
      <div class="step" id="step3"><span class="step-num">3</span> Orario</div>
      <div class="step" id="step4"><span class="step-num">4</span> Conferma</div>
    </div>
    <div id="bookingContent"></div>
  `;

  renderBookingStep1();
}

async function renderBookingStep1() {
  try {
    const services = await api.getServices();
    const html = `
      <h3>Scegli il servizio</h3>
      <div class="services-grid">
        ${services.map(s => `
          <div class="service-card" data-id="${s.id}" onclick="selectService(${s.id}, this)">
            <h4>${s.name}</h4>
            <p class="service-desc">${s.description}</p>
            <div class="service-meta">
              <span class="service-price">&euro;${s.price.toFixed(0)}</span>
              <span class="service-duration">&#128337; ${s.duration_minutes} min${s.max_participants > 1 ? ' | Max ' + s.max_participants + ' pers.' : ''}</span>
            </div>
          </div>
        `).join('')}
      </div>
      <div style="margin-top:20px">
        <button class="btn btn-primary hidden" id="btnNext1" onclick="goToStep(2)">Avanti &#8594;</button>
      </div>
    `;
    document.getElementById('bookingContent').innerHTML = html;
  } catch (err) {
    document.getElementById('bookingContent').innerHTML = `<p>Errore: ${err.message}</p>`;
  }
}

function selectService(id, el) {
  document.querySelectorAll('.service-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  bookingState.service = id;
  document.getElementById('btnNext1').classList.remove('hidden');
}

function goToStep(step) {
  bookingState.step = step;
  document.querySelectorAll('.booking-steps .step').forEach((s, i) => {
    s.classList.remove('active', 'done');
    if (i + 1 < step) s.classList.add('done');
    if (i + 1 === step) s.classList.add('active');
  });

  switch (step) {
    case 1: renderBookingStep1(); break;
    case 2: renderBookingStep2(); break;
    case 3: renderBookingStep3(); break;
    case 4: renderBookingStep4(); break;
  }
}

function renderBookingStep2() {
  const dates = [];
  const today = new Date();
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
  const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push(d);
  }

  const html = `
    <h3>Scegli la data</h3>
    <div class="date-selector">
      ${dates.map(d => {
        const dateStr = d.toISOString().split('T')[0];
        return `
          <div class="date-btn" data-date="${dateStr}" onclick="selectDate('${dateStr}', this)">
            <div class="day-name">${dayNames[d.getDay()]}</div>
            <div class="day-num">${d.getDate()}</div>
            <div class="month">${monthNames[d.getMonth()]}</div>
          </div>
        `;
      }).join('')}
    </div>
    <div style="margin-top:20px; display:flex; gap:8px">
      <button class="btn btn-outline" onclick="goToStep(1)">&#8592; Indietro</button>
      <button class="btn btn-primary hidden" id="btnNext2" onclick="goToStep(3)">Avanti &#8594;</button>
    </div>
  `;
  document.getElementById('bookingContent').innerHTML = html;
}

function selectDate(date, el) {
  document.querySelectorAll('.date-btn').forEach(d => d.classList.remove('selected'));
  el.classList.add('selected');
  bookingState.date = date;
  document.getElementById('btnNext2').classList.remove('hidden');
}

async function renderBookingStep3() {
  const bookingContent = document.getElementById('bookingContent');
  bookingContent.innerHTML = '<div class="loading"><div class="spinner"></div> Caricamento disponibilit&agrave;...</div>';

  try {
    const data = await api.getAvailableSlots(bookingState.date, bookingState.service);

    if (data.slots.length === 0) {
      bookingContent.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">&#128532;</div>
          <h3>Nessuna disponibilit&agrave;</h3>
          <p>Non ci sono slot disponibili per questa data. Prova un altro giorno.</p>
        </div>
        <button class="btn btn-outline" onclick="goToStep(2)">&#8592; Cambia data</button>
      `;
      return;
    }

    const html = `
      <h3>Scegli l'orario</h3>
      <p style="color:var(--gray-500); margin-bottom:8px">${data.service.name} - ${formatDate(bookingState.date)}</p>
      <div class="slots-grid">
        ${data.slots.map((s, i) => `
          <div class="slot-card" onclick="selectSlot(${i}, this)" data-index="${i}">
            <div class="slot-time">${s.start_time}</div>
            <div class="slot-trainer">${s.trainer_name}</div>
            ${s.available_spots < data.service.max_participants ? `<div class="slot-spots">${s.available_spots} posti rimasti</div>` : ''}
          </div>
        `).join('')}
      </div>
      <div style="margin-top:20px; display:flex; gap:8px">
        <button class="btn btn-outline" onclick="goToStep(2)">&#8592; Indietro</button>
        <button class="btn btn-primary hidden" id="btnNext3" onclick="goToStep(4)">Avanti &#8594;</button>
      </div>
    `;
    bookingContent.innerHTML = html;
    // Store slots data for selection
    window._availableSlots = data.slots;
    window._selectedService = data.service;
  } catch (err) {
    bookingContent.innerHTML = `<p>Errore: ${err.message}</p>`;
  }
}

function selectSlot(index, el) {
  document.querySelectorAll('.slot-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  bookingState.slot = window._availableSlots[index];
  document.getElementById('btnNext3').classList.remove('hidden');
}

function renderBookingStep4() {
  const service = window._selectedService;
  const slot = bookingState.slot;

  const html = `
    <div class="card">
      <h3>Riepilogo prenotazione</h3>
      <table style="margin-top:16px">
        <tr><td style="font-weight:600; width:140px">Servizio</td><td>${service.name}</td></tr>
        <tr><td style="font-weight:600">Data</td><td>${formatDate(bookingState.date)}</td></tr>
        <tr><td style="font-weight:600">Orario</td><td>${slot.start_time} - ${slot.end_time}</td></tr>
        <tr><td style="font-weight:600">Trainer</td><td>${slot.trainer_name}</td></tr>
        <tr><td style="font-weight:600">Durata</td><td>${service.duration_minutes} minuti</td></tr>
        <tr><td style="font-weight:600">Prezzo</td><td style="font-size:18px; font-weight:700; color:var(--primary)">&euro;${service.price.toFixed(2)}</td></tr>
      </table>
      <div class="form-group" style="margin-top:16px">
        <label>Note (opzionale)</label>
        <textarea id="bookingNotes" rows="2" placeholder="Eventuali note per il trainer..."></textarea>
      </div>
    </div>
    <div style="margin-top:20px; display:flex; gap:8px">
      <button class="btn btn-outline" onclick="goToStep(3)">&#8592; Indietro</button>
      <button class="btn btn-success btn-block" id="btnConfirm" onclick="confirmBooking()">&#9989; Conferma prenotazione</button>
    </div>
  `;
  document.getElementById('bookingContent').innerHTML = html;
}

async function confirmBooking() {
  const btn = document.getElementById('btnConfirm');
  btn.disabled = true;
  btn.textContent = 'Prenotazione in corso...';

  try {
    await api.createBooking({
      trainer_id: bookingState.slot.trainer_id,
      service_id: bookingState.service,
      date: bookingState.date,
      start_time: bookingState.slot.start_time,
      notes: document.getElementById('bookingNotes').value
    });
    showToast('Prenotazione confermata!');
    navigateTo('my-bookings');
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Conferma prenotazione';
  }
}

// ==================== MY BOOKINGS ====================
async function renderMyBookings() {
  const content = document.getElementById('content');
  const user = api.getUser();

  content.innerHTML = `
    <div class="page-header">
      <h2>Le mie prenotazioni</h2>
      <button class="btn btn-primary" onclick="navigateTo('booking')">&#10133; Nuova</button>
    </div>
    <div class="card">
      <div class="card-header">
        <h3>Prossime</h3>
      </div>
      <div id="upcomingBookings"></div>
    </div>
    <div class="card">
      <div class="card-header"><h3>Passate</h3></div>
      <div id="pastBookings"></div>
    </div>
  `;

  try {
    const today = new Date().toISOString().split('T')[0];
    const upcoming = await api.getBookings({ status: 'confirmed', date_from: today });
    renderBookingsTable(upcoming, 'upcomingBookings', user.role);

    const past = await api.getBookings({ date_to: today });
    const pastFiltered = past.filter(b => b.status !== 'confirmed' || b.date < today);
    renderBookingsTable(pastFiltered, 'pastBookings', user.role);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== MANAGE BOOKINGS (trainer/admin) ====================
async function renderManageBookings() {
  const content = document.getElementById('content');
  const user = api.getUser();

  content.innerHTML = `
    <div class="page-header"><h2>Gestisci prenotazioni</h2></div>
    <div class="card">
      <div id="manageBookingsTable"></div>
    </div>
  `;

  try {
    const bookings = await api.getBookings({ date_from: new Date().toISOString().split('T')[0] });
    renderBookingsTable(bookings, 'manageBookingsTable', user.role);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== MANAGE SERVICES (admin) ====================
async function renderManageServices() {
  const content = document.getElementById('content');

  content.innerHTML = `
    <div class="page-header">
      <h2>Gestione Servizi</h2>
      <button class="btn btn-primary" onclick="showServiceModal()">&#10133; Nuovo servizio</button>
    </div>
    <div id="servicesTable"></div>
  `;

  try {
    const services = await api.getAllServices();
    const rows = services.map(s => `
      <tr>
        <td><strong>${s.name}</strong><br><small style="color:var(--gray-500)">${s.description}</small></td>
        <td>${s.duration_minutes} min</td>
        <td>&euro;${s.price.toFixed(2)}</td>
        <td>${s.max_participants}</td>
        <td>${s.active ? '<span class="badge badge-confirmed">Attivo</span>' : '<span class="badge badge-cancelled">Inattivo</span>'}</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="showServiceModal(${s.id})">Modifica</button>
          ${s.active ? `<button class="btn btn-danger btn-sm" onclick="toggleService(${s.id}, false)">Disattiva</button>` : `<button class="btn btn-success btn-sm" onclick="toggleService(${s.id}, true)">Attiva</button>`}
        </td>
      </tr>
    `).join('');

    document.getElementById('servicesTable').innerHTML = `
      <div class="card table-container">
        <table>
          <thead><tr><th>Servizio</th><th>Durata</th><th>Prezzo</th><th>Max Part.</th><th>Stato</th><th>Azioni</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function showServiceModal(serviceId) {
  let service = null;
  if (serviceId) {
    const services = await api.getAllServices();
    service = services.find(s => s.id === serviceId);
  }

  showModal(`
    <h3>${service ? 'Modifica' : 'Nuovo'} Servizio</h3>
    <form id="serviceForm">
      <div class="form-group">
        <label>Nome</label>
        <input type="text" id="svcName" required value="${service ? service.name : ''}">
      </div>
      <div class="form-group">
        <label>Descrizione</label>
        <textarea id="svcDesc" rows="2">${service ? service.description : ''}</textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Durata (minuti)</label>
          <input type="number" id="svcDuration" required min="15" step="15" value="${service ? service.duration_minutes : 60}">
        </div>
        <div class="form-group">
          <label>Prezzo (&euro;)</label>
          <input type="number" id="svcPrice" required min="0" step="0.01" value="${service ? service.price : ''}">
        </div>
      </div>
      <div class="form-group">
        <label>Max partecipanti</label>
        <input type="number" id="svcMaxPart" required min="1" value="${service ? service.max_participants : 1}">
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Annulla</button>
        <button type="submit" class="btn btn-primary">Salva</button>
      </div>
    </form>
  `);

  document.getElementById('serviceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
      name: document.getElementById('svcName').value,
      description: document.getElementById('svcDesc').value,
      duration_minutes: parseInt(document.getElementById('svcDuration').value),
      price: parseFloat(document.getElementById('svcPrice').value),
      max_participants: parseInt(document.getElementById('svcMaxPart').value)
    };

    try {
      if (service) {
        await api.updateService(service.id, data);
        showToast('Servizio aggiornato');
      } else {
        await api.createService(data);
        showToast('Servizio creato');
      }
      closeModal();
      renderManageServices();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function toggleService(id, active) {
  try {
    await api.updateService(id, { active: active ? 1 : 0 });
    showToast(active ? 'Servizio attivato' : 'Servizio disattivato');
    renderManageServices();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== MANAGE USERS (admin) ====================
async function renderManageUsers() {
  const content = document.getElementById('content');

  content.innerHTML = `
    <div class="page-header"><h2>Gestione Utenti</h2></div>
    <div id="usersTable"></div>
  `;

  try {
    const users = await api.getUsers();
    const roleLabel = { admin: 'Admin', trainer: 'Trainer', client: 'Cliente' };
    const rows = users.map(u => `
      <tr>
        <td><strong>${u.name}</strong></td>
        <td>${u.email}</td>
        <td>${u.phone || '-'}</td>
        <td>
          <select onchange="changeUserRole(${u.id}, this.value)" ${u.role === 'admin' ? 'disabled' : ''}>
            <option value="client" ${u.role === 'client' ? 'selected' : ''}>Cliente</option>
            <option value="trainer" ${u.role === 'trainer' ? 'selected' : ''}>Trainer</option>
            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
          </select>
        </td>
        <td>${formatDate(u.created_at)}</td>
        <td>${u.role !== 'admin' ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">Elimina</button>` : ''}</td>
      </tr>
    `).join('');

    document.getElementById('usersTable').innerHTML = `
      <div class="card table-container">
        <table>
          <thead><tr><th>Nome</th><th>Email</th><th>Telefono</th><th>Ruolo</th><th>Registrato</th><th>Azioni</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function changeUserRole(id, role) {
  try {
    await api.updateUserRole(id, role);
    showToast('Ruolo aggiornato');
  } catch (err) {
    showToast(err.message, 'error');
    renderManageUsers();
  }
}

async function deleteUser(id) {
  if (!confirm('Sei sicuro di voler eliminare questo utente?')) return;
  try {
    await api.deleteUser(id);
    showToast('Utente eliminato');
    renderManageUsers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== MANAGE TRAINERS (admin) ====================
async function renderManageTrainers() {
  const content = document.getElementById('content');

  content.innerHTML = `
    <div class="page-header">
      <h2>Gestione Trainer</h2>
      <button class="btn btn-primary" onclick="showNewTrainerModal()">&#10133; Nuovo Trainer</button>
    </div>
    <div id="trainersTable"></div>
  `;

  try {
    const trainers = await api.getAdminTrainers();
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

    const rows = trainers.map(t => {
      const avail = t.availability.map(a => `${dayNames[a.day_of_week]} ${a.start_time}-${a.end_time}`).join(', ') || 'Non configurata';
      return `
        <tr>
          <td><strong>${t.name}</strong></td>
          <td>${t.email}</td>
          <td>${t.phone || '-'}</td>
          <td style="max-width:300px; font-size:13px">${avail}</td>
          <td><button class="btn btn-outline btn-sm" onclick="showAvailabilityModal(${t.id}, '${t.name}')">Modifica orari</button></td>
        </tr>
      `;
    }).join('');

    document.getElementById('trainersTable').innerHTML = `
      <div class="card table-container">
        <table>
          <thead><tr><th>Nome</th><th>Email</th><th>Telefono</th><th>Disponibilit&agrave;</th><th>Azioni</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function showNewTrainerModal() {
  showModal(`
    <h3>Nuovo Trainer</h3>
    <form id="trainerForm">
      <div class="form-group">
        <label>Nome completo</label>
        <input type="text" id="trName" required>
      </div>
      <div class="form-group">
        <label>Email</label>
        <input type="email" id="trEmail" required>
      </div>
      <div class="form-group">
        <label>Telefono</label>
        <input type="tel" id="trPhone">
      </div>
      <div class="form-group">
        <label>Password</label>
        <input type="password" id="trPassword" required minlength="6">
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Annulla</button>
        <button type="submit" class="btn btn-primary">Crea Trainer</button>
      </div>
    </form>
  `);

  document.getElementById('trainerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.createTrainer({
        name: document.getElementById('trName').value,
        email: document.getElementById('trEmail').value,
        phone: document.getElementById('trPhone').value,
        password: document.getElementById('trPassword').value
      });
      showToast('Trainer creato');
      closeModal();
      renderManageTrainers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function showAvailabilityModal(trainerId, trainerName) {
  const trainers = await api.getAdminTrainers();
  const trainer = trainers.find(t => t.id === trainerId);
  const dayNames = ['Domenica', 'Luned\u00ec', 'Marted\u00ec', 'Mercoled\u00ec', 'Gioved\u00ec', 'Venerd\u00ec', 'Sabato'];

  const availMap = {};
  for (const a of trainer.availability) {
    availMap[a.day_of_week] = a;
  }

  let rows = '';
  for (let d = 1; d <= 6; d++) {
    const a = availMap[d];
    rows += `
      <div class="form-row" style="align-items:center; margin-bottom:8px">
        <label style="min-width:100px">
          <input type="checkbox" class="avail-check" data-day="${d}" ${a ? 'checked' : ''}>
          ${dayNames[d]}
        </label>
        <input type="time" class="avail-start" data-day="${d}" value="${a ? a.start_time : '08:00'}" style="padding:6px">
        <input type="time" class="avail-end" data-day="${d}" value="${a ? a.end_time : '20:00'}" style="padding:6px">
      </div>
    `;
  }
  // Sunday
  const sun = availMap[0];
  rows += `
    <div class="form-row" style="align-items:center; margin-bottom:8px">
      <label style="min-width:100px">
        <input type="checkbox" class="avail-check" data-day="0" ${sun ? 'checked' : ''}>
        ${dayNames[0]}
      </label>
      <input type="time" class="avail-start" data-day="0" value="${sun ? sun.start_time : '09:00'}" style="padding:6px">
      <input type="time" class="avail-end" data-day="0" value="${sun ? sun.end_time : '13:00'}" style="padding:6px">
    </div>
  `;

  showModal(`
    <h3>Disponibilit&agrave; di ${trainerName}</h3>
    <div style="margin:16px 0">${rows}</div>
    <div class="modal-actions">
      <button class="btn btn-outline" onclick="closeModal()">Annulla</button>
      <button class="btn btn-primary" onclick="saveAvailability(${trainerId})">Salva</button>
    </div>
  `);
}

async function saveAvailability(trainerId) {
  const availability = [];
  document.querySelectorAll('.avail-check').forEach(check => {
    if (check.checked) {
      const day = parseInt(check.dataset.day);
      const start = document.querySelector(`.avail-start[data-day="${day}"]`).value;
      const end = document.querySelector(`.avail-end[data-day="${day}"]`).value;
      availability.push({ day_of_week: day, start_time: start, end_time: end });
    }
  });

  try {
    await api.updateTrainerAvailability(trainerId, availability);
    showToast('Disponibilit\u00e0 aggiornata');
    closeModal();
    renderManageTrainers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== BOOKING ACTIONS ====================
async function cancelBooking(id) {
  if (!confirm('Vuoi cancellare questa prenotazione?')) return;
  try {
    await api.cancelBooking(id);
    showToast('Prenotazione cancellata');
    navigateTo(currentPage);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function completeBooking(id) {
  try {
    await api.completeBooking(id);
    showToast('Prenotazione completata');
    navigateTo(currentPage);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== MODAL ====================
function showModal(content) {
  let overlay = document.getElementById('modalOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'modalOverlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal" id="modalContent"></div>';
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
    document.body.appendChild(overlay);
  }
  document.getElementById('modalContent').innerHTML = content;
  requestAnimationFrame(() => overlay.classList.add('active'));
}

function closeModal() {
  const overlay = document.getElementById('modalOverlay');
  if (overlay) {
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 200);
  }
}

// ==================== UTILS ====================
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + (dateStr.includes('T') ? '' : 'T00:00:00'));
  return d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
