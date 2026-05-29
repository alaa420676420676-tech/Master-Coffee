// ══════════════════════════════════════════════════
//  AUTH
// ══════════════════════════════════════════════════
async function loginUser() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  if (!email || !password) { showToast('Please fill all fields.', 'error'); return; }
  showLoading('Signing in...');
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  hideLoading();
  if (error) { showToast(error.message, 'error'); return; }
  closeAuthModal();
  // profile loaded by onAuthStateChange
}

async function registerUser() {
  const first = document.getElementById('signupFirst').value.trim();
  const last  = document.getElementById('signupLast').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const pass  = document.getElementById('signupPassword').value;
  const conf  = document.getElementById('signupConfirm').value;
  if (!first || !last || !email || !pass) { showToast('Please fill all fields.', 'error'); return; }
  if (pass.length < 6) { showToast('Password must be at least 6 characters.', 'error'); return; }
  if (pass !== conf) { showToast('Passwords do not match.', 'error'); return; }
  showLoading('Sending verification code...');
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  hideLoading();
  if (error) { showToast(error.message, 'error'); return; }
  pendingSignupData = { first, last, email, pass };
  pendingVerifyEmail = email;
  document.getElementById('verifyEmailDisplay').textContent = email;
  document.querySelectorAll('.otp-box').forEach(b => b.value = '');
  switchAuthView('verify');
  showToast('Verification code sent! Check your email.', 'success');
}

async function sendReset() {
  const email = document.getElementById('forgotEmail').value.trim();
  if (!email) { showToast('Please enter your email.', 'error'); return; }
  showLoading('Sending reset link...');
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.href
  });
  hideLoading();
  if (error) { showToast(error.message, 'error'); return; }
  document.getElementById('forgotFormPanel').classList.add('hidden');
  document.getElementById('forgotSuccessPanel').classList.remove('hidden');
}

async function resendVerification() {
  if (!pendingVerifyEmail) return;
  showLoading('Resending...');
  const { error } = await sb.auth.signInWithOtp({ email: pendingVerifyEmail, options: { shouldCreateUser: true } });
  hideLoading();
  if (error) { showToast(error.message, 'error'); return; }
  document.querySelectorAll('.otp-box').forEach(b => b.value = '');
  document.getElementById('otpBoxes').querySelector('.otp-box').focus();
  showToast('New verification code sent!', 'success');
}

async function verifyOtpCode() {
  const boxes = document.querySelectorAll('.otp-box');
  const code = Array.from(boxes).map(b => b.value.trim()).join('');
  const errEl = document.getElementById('otpError');
  errEl.classList.add('hidden');
  if (code.length < 6) { errEl.textContent = 'Please enter all 6 digits.'; errEl.classList.remove('hidden'); return; }
  if (!pendingVerifyEmail) { errEl.textContent = 'Session expired — please sign up again.'; errEl.classList.remove('hidden'); return; }
  showLoading('Verifying...');
  const { data: vData, error } = await sb.auth.verifyOtp({ email: pendingVerifyEmail, token: code, type: 'email' });
  if (error) {
    hideLoading();
    errEl.textContent = error.message.includes('expired') ? 'Code expired — request a new one.' : 'Invalid code. Please check and try again.';
    errEl.classList.remove('hidden'); return;
  }
  if (pendingSignupData) {
    const { first, last, pass } = pendingSignupData;
    await sb.auth.updateUser({ password: pass, data: { first_name: first, last_name: last } });
    const uid = vData && vData.user ? vData.user.id : (await sb.auth.getUser()).data?.user?.id;
    if (uid) {
      const isAdm = isAdminEmail(pendingVerifyEmail);
      await sb.from('profiles').upsert({ id: uid, first_name: first, last_name: last, role: isAdm ? 'admin' : 'customer' }, { onConflict: 'id' });
      currentProfile = await loadProfile(uid);
    }
    pendingSignupData = null;
  }
  hideLoading();
  closeAuthModal();
  updateNavAuth();
  showToast('Email verified! Welcome to Master Coffee.', 'success');
}

async function logoutUser() {
  await sb.auth.signOut();
  currentUser = null;
  currentProfile = null;
  cart = [];
  persistCart();
  updateCartUI();
  updateNavAuth();
  navigate('home');
  showToast('Signed out successfully.', 'info');
}

async function loadProfile(userId) {
  const { data } = await sb.from('profiles').select('*').eq('id', userId).single();
  return data;
}

function setAdminNavVisible(visible) {
  const dropdownBtn = document.getElementById('dashboardNavBtn');
  if (dropdownBtn) dropdownBtn.classList.toggle('hidden', !visible);

  ['dashboardTopBtn', 'mobileDashboardBtn'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.toggle('is-visible', visible);
  });
}

function updateNavAuth() {
  const loggedIn = !!currentUser;
  const navUserArea = document.getElementById('navUserArea');
  const navUserLoggedIn = document.getElementById('navUserLoggedIn');
  const mobileAuthBtns = document.getElementById('mobileAuthBtns');
  const mobileLoggedInBtns = document.getElementById('mobileLoggedInBtns');
  const footerAuth = document.getElementById('footerAuthArea');
  const footerUser = document.getElementById('footerUserArea');

  if (loggedIn) {
    const adminAccess = hasAdminAccess();
    navUserArea.classList.add('hidden');
    navUserLoggedIn.classList.remove('hidden');
    navUserLoggedIn.style.display = 'flex';
    if (currentPage === 'profile') renderProfilePage();
    mobileAuthBtns.classList.add('hidden');
    mobileLoggedInBtns.classList.remove('hidden');
    if (footerAuth) footerAuth.classList.add('hidden');
    if (footerUser) footerUser.classList.remove('hidden');
    const ob = document.getElementById('navOrdersBtn');
    if (ob) ob.classList.remove('hidden');
    const mtb = document.getElementById('mobileTrackBtn');
    if (mtb) mtb.classList.remove('hidden');
    if (currentProfile) {
      document.getElementById('navUsername').textContent = currentProfile.first_name;
      document.getElementById('dropdownName').textContent = currentProfile.first_name + ' ' + currentProfile.last_name;
      document.getElementById('dropdownEmail').textContent = currentUser.email;
    } else {
      const fallback = currentUser.email.split('@')[0];
      document.getElementById('navUsername').textContent = fallback;
      document.getElementById('dropdownName').textContent = fallback;
      document.getElementById('dropdownEmail').textContent = currentUser.email;
    }
    setAdminNavVisible(adminAccess);
    updateActiveOrdersBadge();
  } else {
    navUserArea.classList.remove('hidden');
    navUserLoggedIn.classList.add('hidden');
    mobileAuthBtns.classList.remove('hidden');
    mobileLoggedInBtns.classList.add('hidden');
    if (footerAuth) footerAuth.classList.remove('hidden');
    if (footerUser) footerUser.classList.add('hidden');
    const ob = document.getElementById('navOrdersBtn');
    if (ob) ob.classList.add('hidden');
    const trackDot = document.getElementById('navTrackBtn');
    if (trackDot) trackDot.style.display = 'none';
    const mtb = document.getElementById('mobileTrackBtn');
    if (mtb) mtb.classList.add('hidden');
    setAdminNavVisible(false);
  }
}

function openUserMenu() { document.getElementById('userDropdown').classList.toggle('hidden'); }
function closeUserMenu() { document.getElementById('userDropdown').classList.add('hidden'); }
function toggleMobileMenu() {
  const m = document.getElementById('mobileMenu');
  const icon = document.getElementById('mobileMenuIcon');
  m.classList.toggle('hidden');
  icon.className = m.classList.contains('hidden') ? 'fas fa-bars text-lg' : 'fas fa-times text-lg';
}
function togglePass(id, btn) {
  const inp = document.getElementById(id);
  inp.type = inp.type === 'password' ? 'text' : 'password';
  btn.innerHTML = inp.type === 'password' ? '<i class="fas fa-eye"></i>' : '<i class="fas fa-eye-slash"></i>';
}
