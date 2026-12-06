import {
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithCustomToken,
  signInWithEmailLink,
} from 'firebase/auth';
import { firebaseAuth, firebaseAuthReady } from './firebase.js';
import {
  AuthFlowError,
  completeFirebaseSession,
  redirectAfterAuth,
  requestAuthApi,
} from './auth-session.js';

const departmentOptions = [];
document.querySelectorAll('[data-department-list]').forEach((list) => {
  departmentOptions.forEach((department) => {
    const option = document.createElement('option');
    option.value = department;
    list.append(option);
  });
});

const semestersByYear = {
  1: ['1', '2'],
  2: ['3', '4'],
  3: ['5', '6'],
  4: ['7', '8'],
};

const studyYear = document.querySelector('[data-study-year]');
const studySemester = document.querySelector('[data-study-semester]');

function updateSemesterOptions() {
  if (!studyYear || !studySemester) return;
  const semesterNumbers = semestersByYear[studyYear.value] || [];
  studySemester.replaceChildren(new Option('Select semester', ''));
  semesterNumbers.forEach((semester) => {
    studySemester.add(new Option(semester, semester));
  });
  studySemester.disabled = !studyYear.value || studyYear.disabled;
}

studyYear?.addEventListener('change', updateSemesterOptions);
updateSemesterOptions();

function displayStatus(element, message, state = 'info') {
  if (!element) return;
  element.textContent = message;
  element.dataset.state = state;
  element.hidden = false;
}

function setBusy(form, busy, label = 'Working…') {
  const button = form.querySelector('button[type="submit"], [data-busy-button]');
  if (!button) return;
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = label;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
  }
}

function userFacingError(error) {
  if (error instanceof AuthFlowError) return error.message;
  const code = error?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'Enable the required sign-in method in Firebase Authentication.';
  }
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/weak-password') return 'Choose a stronger password.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Wait a little and try again.';
  if (code === 'auth/invalid-action-code' || code === 'auth/expired-action-code') {
    return 'This email link is invalid or expired. Request a new link.';
  }
  return 'The request could not be completed. Please try again.';
}

function logAuthDiagnostic(operation, error) {
  const details = {
    operation,
    code: typeof error?.code === 'string' ? error.code : 'unknown_error',
    ...(Number.isInteger(error?.status) && error.status > 0 ? { httpStatus: error.status } : {}),
  };
  if (error?.diagnostic && typeof error.diagnostic === 'object') {
    if (typeof error.diagnostic.operation === 'string') {
      details.backendOperation = error.diagnostic.operation;
    }
    if (typeof error.diagnostic.code === 'string') {
      details.backendCode = error.diagnostic.code;
    }
    if (Number.isInteger(error.diagnostic.httpStatus)) {
      details.backendHttpStatus = error.diagnostic.httpStatus;
    }
  }
  if (typeof error?.message === 'string') {
    details.message = error.message
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted email]')
      .replace(/\b(password|token|key)\s*[=:]\s*[^\s,;]+/gi, '$1=[redacted]');
  }
  console.error('[MITS authentication diagnostic]', details);
}

async function ensureFirebaseAuth() {
  if (!firebaseAuth) {
    throw new AuthFlowError('Firebase configuration is missing. Add the Web App values to .env.local and restart the server.', 'firebase_not_configured');
  }
  await firebaseAuthReady;
  return firebaseAuth;
}

async function signInFromWorkerToken(customToken) {
  const auth = await ensureFirebaseAuth();
  const credential = await signInWithCustomToken(auth, customToken);
  return credential.user;
}

async function finishLogin(customToken) {
  const user = await signInFromWorkerToken(customToken);
  await completeFirebaseSession(user);
  redirectAfterAuth();
}

function setFormStatus(form, message, state = 'info', selector = '[data-form-status]') {
  displayStatus(form.querySelector(selector), message, state);
}

function returnPath() {
  return new URLSearchParams(location.search).get('next') || '';
}

function setWizardStep(form, stepName) {
  const stepNames = ['account', 'verification', 'academic', 'complete'];
  const activeIndex = stepNames.indexOf(stepName);
  if (activeIndex < 0) return;

  form.querySelectorAll('[data-registration-panel]').forEach((panel) => {
    const active = panel.dataset.registrationPanel === stepName;
    panel.hidden = !active;
    panel.querySelectorAll('input, select, textarea').forEach((field) => {
      field.disabled = !active;
    });
  });

  document.querySelectorAll('[data-wizard-indicator]').forEach((indicator) => {
    const index = stepNames.indexOf(indicator.dataset.wizardIndicator);
    if (index === activeIndex) indicator.setAttribute('aria-current', 'step');
    else indicator.removeAttribute('aria-current');
    if (index > activeIndex) indicator.setAttribute('aria-disabled', 'true');
    else indicator.removeAttribute('aria-disabled');
  });

  if (stepName === 'academic') updateSemesterOptions();
}

function validatePanel(panel, password, confirmPassword) {
  if (password && confirmPassword) {
    confirmPassword.setCustomValidity(
      confirmPassword.value === password.value ? '' : 'Passwords do not match.',
    );
  }
  const fields = [...panel.querySelectorAll('input, select, textarea')]
    .filter((field) => !field.disabled);
  for (const field of fields) {
    if (!field.reportValidity()) return false;
  }
  return true;
}

function studentRegistration() {
  const form = document.querySelector('[data-student-registration]');
  if (!form) return;

  const accountPanel = form.querySelector('[data-registration-panel="account"]');
  const verificationPanel = form.querySelector('[data-registration-panel="verification"]');
  const academicPanel = form.querySelector('[data-registration-panel="academic"]');
  const accountEmail = form.querySelector('#student-email');
  const accountId = form.querySelector('#student-id');
  const accountPassword = form.querySelector('#student-password');
  const accountConfirm = form.querySelector('#student-confirm-password');
  const verifyEmail = form.querySelector('#student-verify-email');
  const verifyId = form.querySelector('#student-verify-id');
  const verifyPassword = form.querySelector('#student-verify-password');
  const finalStudentId = form.querySelector('#student-final-id');
  let activeUser = null;

  function copyAccountDetailsToVerification() {
    verifyEmail.value = accountEmail.value.trim();
    verifyId.value = accountId.value.trim();
    verifyPassword.value = accountPassword.value;
  }

  async function checkVerification() {
    if (!validatePanel(verificationPanel)) return;
    const status = form.querySelector('[data-verification-status]');
    const verifyButton = form.querySelector('[data-student-verify]');
    verifyButton.disabled = true;
    try {
      await ensureFirebaseAuth();
      const result = await requestAuthApi('/api/student/verify-registration', {
        email: verifyEmail.value,
        studentId: verifyId.value,
        password: verifyPassword.value,
      });
      if (result.status !== 'verified' || !result.customToken) {
        displayStatus(status, 'Your email is not verified yet. Open the verification link, then check again.', 'warning');
        return;
      }
      activeUser = await signInFromWorkerToken(result.customToken);
      finalStudentId.value = verifyId.value.trim();
      setWizardStep(form, 'academic');
      displayStatus(form.querySelector('[data-registration-status]'), 'Email verified. Complete your academic and personal details.', 'success');
    } catch (error) {
      logAuthDiagnostic('student email verification check', error);
      displayStatus(status, userFacingError(error), 'error');
    } finally {
      verifyButton.disabled = false;
    }
  }

  form.querySelector('[data-student-register]')?.addEventListener('click', async () => {
    if (!validatePanel(accountPanel, accountPassword, accountConfirm)) return;
    const button = form.querySelector('[data-student-register]');
    const status = form.querySelector('[data-registration-status]');
    button.disabled = true;
    try {
      await ensureFirebaseAuth();
      const result = await requestAuthApi('/api/student/register', {
        email: accountEmail.value,
        studentId: accountId.value,
        password: accountPassword.value,
        next: returnPath(),
      });
      copyAccountDetailsToVerification();
      setWizardStep(form, 'verification');
      if (result.status === 'verified' && result.customToken) {
        activeUser = await signInFromWorkerToken(result.customToken);
        finalStudentId.value = accountId.value.trim();
        setWizardStep(form, 'academic');
        displayStatus(status, 'This email is already verified. Complete your profile details.', 'success');
      } else {
        displayStatus(
          form.querySelector('[data-verification-status]'),
          'A verification email was sent. Verify the address, then return and check verification.',
          'success',
        );
      }
    } catch (error) {
      logAuthDiagnostic('student account creation and verification email', error);
      displayStatus(status, userFacingError(error), 'error');
    } finally {
      button.disabled = false;
    }
  });

  form.querySelector('[data-student-verify]')?.addEventListener('click', checkVerification);

  form.querySelector('[data-student-resend]')?.addEventListener('click', async () => {
    if (!validatePanel(verificationPanel)) return;
    const button = form.querySelector('[data-student-resend]');
    const status = form.querySelector('[data-verification-status]');
    button.disabled = true;
    try {
      const result = await requestAuthApi('/api/student/resend', {
        email: verifyEmail.value,
        studentId: verifyId.value,
        password: verifyPassword.value,
        next: returnPath(),
      });
      if (result.status === 'verified') {
        await checkVerification();
      } else {
        displayStatus(status, 'A new verification email was sent.', 'success');
      }
    } catch (error) {
      logAuthDiagnostic('student verification email resend', error);
      displayStatus(status, userFacingError(error), 'error');
    } finally {
      button.disabled = false;
    }
  });

  form.querySelectorAll('[data-wizard-continue]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!validatePanel(academicPanel)) return;
      setWizardStep(form, button.dataset.wizardContinue);
    });
  });

  form.querySelector('[data-student-complete]')?.addEventListener('click', async () => {
    const status = form.querySelector('[data-completion-status]');
    if (!activeUser) {
      displayStatus(status, 'Verify your email before completing registration.', 'error');
      return;
    }
    const button = form.querySelector('[data-student-complete]');
    button.disabled = true;
    displayStatus(status, 'Saving your profile…');
    try {
      const result = await requestAuthApi('/api/student/complete', {
        studentId: finalStudentId.value,
        fullName: form.querySelector('#student-full-name').value,
        course: form.querySelector('#student-course').value,
        department: form.querySelector('#student-department').value,
        year: form.querySelector('#student-year').value,
        semester: form.querySelector('#student-semester').value,
      }, activeUser);
      displayStatus(status, 'Registration complete. Opening the college map…', 'success');
      window.setTimeout(redirectAfterAuth, 600);
    } catch (error) {
      logAuthDiagnostic('student Firestore profile completion', error);
      displayStatus(status, userFacingError(error), 'error');
      button.disabled = false;
    }
  });

  form.querySelectorAll('[data-wizard-back]').forEach((button) => {
    button.addEventListener('click', () => setWizardStep(form, button.dataset.wizardBack));
  });

  const verificationStatus = new URLSearchParams(location.search).get('verified') === '1';
  setWizardStep(form, verificationStatus ? 'verification' : 'account');
  if (verificationStatus) {
    displayStatus(
      form.querySelector('[data-verification-status]'),
      'Return from your email link. Enter your registration details here and check verification.',
      'info',
    );
  }
}

function loginForm(selector, endpoint) {
  const form = document.querySelector(selector);
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    setBusy(form, true, 'Signing in…');
    try {
      await ensureFirebaseAuth();
      const fields = Object.fromEntries(new FormData(form));
      const result = await requestAuthApi(endpoint, fields);
      if (!result.customToken) throw new AuthFlowError('The account could not be authorized.', 'access_denied');
      await finishLogin(result.customToken);
    } catch (error) {
      setFormStatus(form, userFacingError(error), 'error');
    } finally {
      setBusy(form, false);
    }
  });
}

function passwordResetForm(selector, endpoint, inputName) {
  const form = document.querySelector(selector);
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    setBusy(form, true, 'Sending…');
    try {
      await requestAuthApi(endpoint, {
        [inputName]: form.querySelector(`[name="${inputName}"]`).value,
      });
      setFormStatus(form, 'If the account is eligible, a password reset email will be sent.', 'success');
    } catch (error) {
      setFormStatus(form, userFacingError(error), 'error');
    } finally {
      setBusy(form, false);
    }
  });
}

function teacherRegistration() {
  const form = document.querySelector('[data-teacher-registration]');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const password = form.querySelector('[name="password"]');
    const confirmPassword = form.querySelector('[name="confirmPassword"]');
    confirmPassword.setCustomValidity(
      confirmPassword.value === password.value ? '' : 'Passwords do not match.',
    );
    if (!confirmPassword.reportValidity()) return;
    setBusy(form, true, 'Checking…');
    try {
      await ensureFirebaseAuth();
      const result = await requestAuthApi('/api/teacher/register', {
        email: form.querySelector('[name="email"]').value,
        password: password.value,
        fullName: form.querySelector('[name="fullName"]').value,
        department: form.querySelector('[name="department"]').value,
        next: returnPath(),
      });
      if (result.customToken) {
        await finishLogin(result.customToken);
        return;
      }
      setFormStatus(
        form,
        result.message || 'If this address is eligible, a verification link will be sent. Verify it and submit the same details here to finish registration.',
        'info',
      );
    } catch (error) {
      setFormStatus(form, userFacingError(error), 'error');
    } finally {
      setBusy(form, false);
    }
  });
}

function guestRegistration() {
  const form = document.querySelector('[data-guest-registration]');
  if (!form) return;
  const emailInput = form.querySelector('[name="email"]');
  const emailLinkDetected = firebaseAuth && isSignInWithEmailLink(firebaseAuth, location.href);
  const applicationTicket = new URLSearchParams(location.search).get('application');
  const savedEmail = sessionStorage.getItem('guest-signin-email');
  if (emailLinkDetected) {
    if (savedEmail) emailInput.value = savedEmail;
    const submit = form.querySelector('button[type="submit"]');
    submit.textContent = 'Complete guest sign-in';
    displayStatus(
      form.querySelector('[data-form-status]'),
      'Email link detected. Continue with the same email address to activate temporary access.',
      'info',
    );
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (emailLinkDetected) {
      const email = emailInput.value.trim();
      if (!email || !applicationTicket) {
        setFormStatus(form, 'This sign-in link is incomplete. Start guest registration again.', 'error');
        return;
      }
      setBusy(form, true, 'Verifying…');
      try {
        const auth = await ensureFirebaseAuth();
        let user = auth.currentUser;
        if (!user || user.email?.toLowerCase() !== email.toLowerCase()) {
          const credential = await signInWithEmailLink(auth, email, location.href);
          user = credential.user;
        }
        await requestAuthApi('/api/guest/complete', { applicationTicket }, user);
        sessionStorage.removeItem('guest-signin-email');
        const cleanedUrl = new URL(location.href);
        ['application', 'mode', 'oobCode', 'apiKey', 'lang'].forEach((key) => cleanedUrl.searchParams.delete(key));
        history.replaceState(null, '', `${cleanedUrl.pathname}${cleanedUrl.search}`);
        redirectAfterAuth();
      } catch (error) {
        setFormStatus(form, userFacingError(error), 'error');
        setBusy(form, false);
      }
      return;
    }

    if (!form.reportValidity()) return;
    setBusy(form, true, 'Sending link…');
    try {
      const auth = await ensureFirebaseAuth();
      const details = {
        fullName: form.querySelector('[name="fullName"]').value.trim(),
        mobile: form.querySelector('[name="mobile"]').value.trim(),
        email: emailInput.value.trim(),
        purpose: form.querySelector('[name="purpose"]').value.trim(),
        durationDays: Number(form.querySelector('[name="durationDays"]').value),
      };
      const { applicationTicket: ticket } = await requestAuthApi('/api/guest/application', details);
      const callback = new URL('/guest-register.html', location.origin);
      callback.searchParams.set('application', ticket);
      const next = new URLSearchParams(location.search).get('next');
      if (next && next.startsWith('/') && !next.startsWith('//')) {
        callback.searchParams.set('next', next);
      }
      await sendSignInLinkToEmail(auth, details.email, {
        url: callback.href,
        handleCodeInApp: true,
      });
      sessionStorage.setItem('guest-signin-email', details.email);
      setFormStatus(form, 'A passwordless sign-in link was sent. Open it in this browser to activate your visit.', 'success');
    } catch (error) {
      setFormStatus(form, userFacingError(error), 'error');
    } finally {
      setBusy(form, false);
    }
  });
}

function studentAcademicDetails() {
  const form = document.querySelector('[data-student-academic-details]');
  if (!form) return;
  const yearSelect = form.querySelector('[data-study-year]');
  const semesterSelect = form.querySelector('[data-study-semester]');
  const submitButton = form.querySelector('button[type="submit"]');
  const status = form.querySelector('[data-form-status]');
  let currentUser = null;
  submitButton.disabled = true;

  ensureFirebaseAuth().then((auth) => {
    onAuthStateChanged(auth, async (user) => {
      currentUser = null;
      yearSelect.disabled = true;
      yearSelect.value = '';
      updateSemesterOptions();
      submitButton.disabled = true;
      if (!user) {
        displayStatus(status, 'Sign in with your student account to load your academic details.', 'error');
        return;
      }
      currentUser = user;
      try {
        const profile = await requestAuthApi('/api/student/academic-profile', {}, user);
        const year = String(profile.year);
        const semester = String(profile.semester);
        if (!semestersByYear[year]?.includes(semester)) {
          throw new AuthFlowError('Your academic details could not be loaded. Contact the site administrator.', 'invalid_academic_profile');
        }
        yearSelect.disabled = false;
        yearSelect.value = year;
        updateSemesterOptions();
        semesterSelect.value = semester;
        submitButton.disabled = false;
        displayStatus(status, 'Your current academic details are loaded.', 'success');
      } catch (error) {
        displayStatus(status, userFacingError(error), 'error');
      }
    });
  }).catch((error) => {
    displayStatus(status, userFacingError(error), 'error');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser || !form.reportValidity()) return;
    setBusy(form, true, 'Saving…');
    try {
      await requestAuthApi('/api/student/academic-update', {
        year: yearSelect.value,
        semester: semesterSelect.value,
      }, currentUser);
      displayStatus(status, 'Your academic year and semester have been updated.', 'success');
    } catch (error) {
      displayStatus(status, userFacingError(error), 'error');
    } finally {
      setBusy(form, false);
    }
  });
}

studentRegistration();
loginForm('[data-student-signin]', '/api/student/login');
loginForm('[data-teacher-signin]', '/api/teacher/login');
passwordResetForm('[data-student-password-reset]', '/api/student/password-reset', 'studentId');
passwordResetForm('[data-teacher-password-reset]', '/api/teacher/password-reset', 'email');
teacherRegistration();
guestRegistration();
studentAcademicDetails();
