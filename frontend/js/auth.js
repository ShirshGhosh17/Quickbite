// =============================================
//  Auth — login / register / logout
// =============================================

function showModal(tab = 'login') {
  document.getElementById('modalOverlay').classList.remove('hidden');
  switchTab(tab);
}

function closeModal() {
  document.getElementById('modalOverlay').classList.add('hidden');
}

function switchTab(tab) {
  document.getElementById('loginForm').classList.toggle('hidden',    tab !== 'login');
  document.getElementById('registerForm').classList.toggle('hidden', tab !== 'register');
  document.getElementById('tabLogin').classList.toggle('active',    tab === 'login');
  document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
}

function toggleRoleFields() {
  const role = document.getElementById('regRole').value;
  document.getElementById('customerFields').classList.toggle('hidden',    role !== 'customer');
  document.getElementById('restaurantFields').classList.toggle('hidden',  role !== 'restaurant');
  document.getElementById('partnerFields').classList.toggle('hidden',     role !== 'delivery_partner');
}

async function handleLogin() {
  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl    = document.getElementById('loginError');

  if (!email || !password) {
    showErr(errEl, 'Please fill in all fields'); return;
  }
  errEl.classList.add('hidden');

  try {
    const data = await api.login({ email, password });
    localStorage.setItem('qb_token', data.token);
    localStorage.setItem('qb_user',  JSON.stringify(data.user));
    closeModal();
    updateNavbar();
    showToast('Welcome back, ' + data.user.firstname + '! 👋', 'success');
    setTimeout(() => redirectByRole(data.user.role), 1000);
  } catch (err) {
    showErr(errEl, err.message);
  }
}

async function handleRegister() {
  const errEl = document.getElementById('regError');
  const role  = document.getElementById('regRole').value;

  const body = {
    firstname: document.getElementById('regFirstname').value.trim(),
    lastname:  document.getElementById('regLastname').value.trim(),
    email:     document.getElementById('regEmail').value.trim(),
    password:  document.getElementById('regPassword').value,
    role,
  };

  if (role === 'customer') {
    body.phoneno = document.getElementById('regPhone').value.trim();
    body.address = document.getElementById('regAddress').value.trim();
  } else if (role === 'restaurant') {
    body.location   = document.getElementById('regLocation').value.trim();
    body.contact_no = document.getElementById('regContact').value.trim();
  } else if (role === 'delivery_partner') {
    body.phoneno = document.getElementById('regPartnerPhone').value.trim();
    body.vehicle = document.getElementById('regVehicle').value.trim();
  }

  if (!body.firstname || !body.lastname || !body.email || !body.password) {
    showErr(errEl, 'Please fill all required fields'); return;
  }
  errEl.classList.add('hidden');

  try {
    await api.register(body);
    showToast('Account created! Please login.', 'success');
    switchTab('login');
  } catch (err) {
    showErr(errEl, err.message);
  }
}

function logout() {
  localStorage.removeItem('qb_token');
  localStorage.removeItem('qb_user');
  updateNavbar();
  showToast('Logged out');
  setTimeout(() => window.location.href = '/index.html', 800);
}

function updateNavbar() {
  const user  = api.getUser();
  const auth  = document.getElementById('navAuth');
  const uEl   = document.getElementById('navUser');
  const greet = document.getElementById('userGreeting');
  if (user) {
    auth?.classList.add('hidden');
    uEl?.classList.remove('hidden');
    if (greet) greet.textContent = `Hi, ${user.firstname}`;
  } else {
    auth?.classList.remove('hidden');
    uEl?.classList.add('hidden');
  }
}

function redirectByRole(role) {
  const base = window.location.pathname.includes('/pages/') ? '../' : '';
  if (role === 'customer')          window.location.href = base + 'pages/restaurants.html';
  else if (role === 'restaurant')   window.location.href = base + 'pages/restaurant-dashboard.html';
  else if (role === 'delivery_partner') window.location.href = base + 'pages/delivery-dashboard.html';
}

function showErr(el, msg) {
  el.textContent = msg;
  el.classList.remove('hidden');
}