import {
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import { firebaseAuth, firebaseAuthReady } from './firebase.js';

const mapPages = new Set([
  '/classrooms',
  '/classrooms.html',
  '/labs',
  '/labs.html',
  '/essentials',
  '/essentials.html',
  '/staff-rooms',
  '/staff-rooms.html',
  '/academic-team',
  '/academic-team.html',
  '/3d-map',
  '/3d-map.html',
  '/student-academic-details',
  '/student-academic-details.html',
]);
const sessionRestorePages = new Set([
  '/signin',
  '/signin.html',
]);

export class AuthFlowError extends Error {
  constructor(message, code = 'request_failed', status = 0, diagnostic = null) {
    super(message);
    this.code = code;
    this.status = status;
    this.diagnostic = diagnostic;
  }
}

function authApiBase() {
  const configuredUrl = import.meta.env.VITE_AUTH_API_URL?.trim();
  if (configuredUrl) return configuredUrl.replace(/\/+$/, '');
  if (location.port === '5173') {
    return `${location.protocol}//${location.hostname}:8787`;
  }
  return location.origin;
}

export async function requestAuthApi(path, body = {}, user = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) {
    headers.Authorization = `Bearer ${await user.getIdToken()}`;
  }
  let response;
  try {
    response = await fetch(`${authApiBase()}${path}`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthFlowError('The authentication service could not be reached.', 'network_error');
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new AuthFlowError('The authentication service returned an invalid response.', 'invalid_response', response.status);
  }
  if (!response.ok) {
    throw new AuthFlowError(
      result.error || 'The request could not be completed.',
      result.code || 'request_failed',
      response.status,
      result.diagnostic || null,
    );
  }
  return result;
}

export async function completeFirebaseSession(user) {
  return requestAuthApi('/api/session', {}, user);
}

export function redirectAfterAuth() {
  const next = new URLSearchParams(location.search).get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    const destination = new URL(next, location.origin);
    if (destination.origin === location.origin) {
      location.replace(destination.href);
      return;
    }
  }
  location.replace('/index.html');
}

function preserveNextParameter() {
  const next = new URLSearchParams(location.search).get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//')) return;
  document.querySelectorAll('a[href]').forEach((link) => {
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin) return;
    if (!target.pathname.endsWith('.html')) return;
    target.searchParams.set('next', next);
    link.href = `${target.pathname}${target.search}${target.hash}`;
  });
}

function createSignOutControl(role) {
  const navigation = document.querySelector('.nav-shell')
    || document.querySelector('.campus-nav');
  if (!navigation || navigation.querySelector('[data-sign-out]')) return;

  if (role === 'student' && !navigation.querySelector('[data-student-academic-details]')) {
    const link = document.createElement('a');
    link.href = '/student-academic-details.html';
    link.dataset.studentAcademicDetails = '';
    link.setAttribute('aria-label', 'Update academic details');
    link.title = 'Update academic details';
    link.className = 'nav-cta inline-flex h-9 items-center gap-2 rounded-full border border-brand-200 px-4 text-sm font-bold text-gray-800 transition-colors hover:bg-brand-50';
    link.innerHTML = '<svg class="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M7 3h7l5 5v12a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1h1zm6 0v5h5M8 13h8m-8 4h8" /></svg><span class="cta-label">Academic details</span>';
    navigation.append(link);
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.signOut = '';
  button.className = 'nav-cta inline-flex h-9 items-center gap-2 rounded-full bg-brand-600 px-4 text-sm font-bold text-white transition-colors hover:bg-brand-700';
  button.textContent = 'Sign out';
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await requestAuthApi('/api/logout');
      await signOut(firebaseAuth);
      location.replace('/signin.html');
    } catch (error) {
      button.disabled = false;
      const status = navigation.querySelector('[data-sign-out-status]')
        || document.createElement('p');
      status.dataset.signOutStatus = '';
      status.className = 'account-form-status';
      status.setAttribute('role', 'status');
      status.textContent = error.message || 'Sign out could not be completed.';
      if (!status.isConnected) navigation.append(status);
    }
  });
  navigation.append(button);
}

function showAccessError(message) {
  const main = document.querySelector('main') || document.body;
  const status = document.createElement('p');
  status.className = 'account-form-status';
  status.setAttribute('role', 'alert');
  status.textContent = message;
  main.prepend(status);
}

function showAuthNotice() {
  const params = new URLSearchParams(location.search);
  if (params.get('authError') === 'firebase-not-configured') {
    showAccessError('Firebase authentication is not configured. Contact the site administrator.');
  } else if (params.get('reason') === 'authentication-required') {
    showAccessError('Sign in to access the college map.');
  }
}

async function guardMapPage() {
  if (!mapPages.has(location.pathname)) return;
  if (!firebaseAuth) {
    redirectToSignIn('firebase-not-configured');
    return;
  }
  try {
    await firebaseAuthReady;
  } catch {
    redirectToSignIn('firebase-not-configured');
    return;
  }
  onAuthStateChanged(firebaseAuth, async (user) => {
    if (!user) {
      const returnPath = `${location.pathname}${location.search}`;
      location.replace(`/signin.html?next=${encodeURIComponent(returnPath)}`);
      return;
    }
    try {
      const session = await completeFirebaseSession(user);
      createSignOutControl(session.role);
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        await signOut(firebaseAuth);
        const returnPath = `${location.pathname}${location.search}`;
        location.replace(`/signin.html?next=${encodeURIComponent(returnPath)}`);
        return;
      }
      showAccessError(error.message || 'Access could not be verified. Reload and try again.');
    }
  });
}

function redirectToSignIn(errorCode) {
  const returnPath = `${location.pathname}${location.search}`;
  const target = new URL('/signin.html', location.origin);
  target.searchParams.set('next', returnPath);
  target.searchParams.set('authError', errorCode);
  location.replace(target.href);
}

async function restoreSessionOnAuthPages() {
  if (!sessionRestorePages.has(location.pathname) || !firebaseAuth) return;
  try {
    await firebaseAuthReady;
  } catch {
    showAccessError('Firebase authentication could not be initialized.');
    return;
  }
  onAuthStateChanged(firebaseAuth, async (user) => {
    if (!user) return;
    try {
      await completeFirebaseSession(user);
      redirectAfterAuth();
    } catch (error) {
      if (error.status >= 500) showAccessError(error.message);
    }
  });
}

preserveNextParameter();
showAuthNotice();
guardMapPage();
restoreSessionOnAuthPages();
