/**
 * PulseLoop Auth Page Controller (login.html & register.html)
 */
document.addEventListener('DOMContentLoaded', async () => {
  await PulseAPI.redirectIfAuthenticated();

  // Password visibility toggle
  document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.togglePw;
      const input = document.getElementById(targetId);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      btn.textContent = showing ? '👁' : '🙈';
    });
  });

  // Login form
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    const errBox = document.getElementById('auth-error');
    const submitBtn = document.getElementById('login-submit');
    const fillDemoBtn = document.getElementById('fill-demo-btn');

    if (fillDemoBtn) {
      fillDemoBtn.addEventListener('click', () => {
        document.getElementById('login-identifier').value = 'maya@pulseloop.dev';
        document.getElementById('login-password').value = 'Password123!';
        errBox.classList.remove('visible');
      });
    }

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.remove('visible');

      const identifier = document.getElementById('login-identifier').value.trim();
      const password = document.getElementById('login-password').value;

      if (!identifier || !password) {
        errBox.textContent = 'Please enter your email/username and password.';
        errBox.classList.add('visible');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';
      try {
        const res = await PulseAPI.request('/api/auth/login', {
          method: 'POST',
          body: { identifier, password },
          skipAuthRedirect: true,
        });
        PulseAPI.setToken(res.token);
        PulseAPI.setUser(res.user);
        window.location.href = '/';
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Log In';
      }
    });
  }

  // Register form
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    const errBox = document.getElementById('auth-error');
    const submitBtn = document.getElementById('register-submit');

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.remove('visible');

      const fullName = document.getElementById('reg-fullname').value.trim();
      const username = document.getElementById('reg-username').value.trim().toLowerCase();
      const email = document.getElementById('reg-email').value.trim().toLowerCase();
      const password = document.getElementById('reg-password').value;

      if (!fullName || !username || !email || !password) {
        errBox.textContent = 'All fields are required.';
        errBox.classList.add('visible');
        return;
      }

      if (!/^[a-z0-9._]{3,30}$/.test(username)) {
        errBox.textContent = 'Username must be 3–30 chars (letters, numbers, dots, underscores).';
        errBox.classList.add('visible');
        return;
      }

      if (password.length < 6) {
        errBox.textContent = 'Password must be at least 6 characters long.';
        errBox.classList.add('visible');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
      try {
        const res = await PulseAPI.request('/api/auth/register', {
          method: 'POST',
          body: { fullName, username, email, password },
          skipAuthRedirect: true,
        });
        PulseAPI.setToken(res.token);
        PulseAPI.setUser(res.user);
        window.location.href = '/';
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
      }
    });
  }
});
