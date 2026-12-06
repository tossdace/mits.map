const SESSION_COOKIE = 'mits_session';
const SESSION_LIFETIME_SECONDS = 60 * 60;
const MAX_REQUEST_BODY_BYTES = 16 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const protectedPages = new Set([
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
const studentOnlyPages = new Set([
  '/student-academic-details',
  '/student-academic-details.html',
]);
const authPages = new Set([
  '/signin',
  '/signin.html',
  '/student-signin',
  '/student-signin.html',
  '/student-register',
  '/student-register.html',
  '/teacher-signin',
  '/teacher-signin.html',
  '/teacher-register',
  '/teacher-register.html',
  '/guest-register',
  '/guest-register.html',
]);

let cachedAccessToken;
let cachedAccessTokenExpiry = 0;
let cachedServiceAccount;
let cachedJwks;
let cachedJwksExpiry = 0;

class HttpError extends Error {
  constructor(status, code, message, diagnostic = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.diagnostic = diagnostic;
  }
}

class FirestoreError extends Error {
  constructor(status) {
    super('Firestore request failed.');
    this.status = status;
  }
}

function localDiagnostic(request, error) {
  const hostname = new URL(request.url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(hostname) || !error?.diagnostic) return {};
  return { diagnostic: error.diagnostic };
}

function withDiagnostic(error, operation) {
  if (error && typeof error === 'object') {
    error.diagnostic = {
      operation,
      code: typeof error.code === 'string' ? error.code : 'internal_error',
      ...(Number.isInteger(error.status) ? { httpStatus: error.status } : {}),
    };
  }
  return error;
}

function jsonResponse(request, env, body, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...corsHeaders(request, env),
    ...extraHeaders,
  });
  return new Response(JSON.stringify(body), { status, headers });
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return {};

  const allowedOrigins = new Set([
    new URL(request.url).origin,
    ...(env.DEV_ORIGINS || '').split(',').map((item) => item.trim()).filter(Boolean),
  ]);
  if (!allowedOrigins.has(origin)) {
    throw new HttpError(403, 'origin_not_allowed', 'Request origin is not allowed.');
  }

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

async function readJson(request) {
  const contentLength = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
    throw new HttpError(413, 'request_too_large', 'Request body is too large.');
  }
  const reader = request.body?.getReader();
  if (!reader) {
    throw new HttpError(400, 'invalid_json', 'Request body must contain valid JSON.');
  }
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_REQUEST_BODY_BYTES) {
      await reader.cancel();
      throw new HttpError(413, 'request_too_large', 'Request body is too large.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  chunks.forEach((chunk) => {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  });
  let body;
  try {
    body = JSON.parse(decoder.decode(bytes));
  } catch {
    throw new HttpError(400, 'invalid_json', 'Request body must contain valid JSON.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'invalid_body', 'Request body must be an object.');
  }
  return body;
}

function requiredText(value, label, maxLength) {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'invalid_input', `${label} is required.`);
  }
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) {
    throw new HttpError(400, 'invalid_input', `${label} is invalid.`);
  }
  return normalized;
}

function normalizeEmail(email) {
  return requiredText(email, 'Email', 254).toLowerCase();
}

function safeReturnPath(value, origin) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '';
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return '';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '';
  }
}

function normalizeStudentId(value) {
  const studentId = requiredText(value, 'Student ID', 40);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9/-]{1,39}$/.test(studentId)) {
    throw new HttpError(400, 'invalid_student_id', 'Student ID format is invalid.');
  }
  return studentId.toUpperCase();
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new HttpError(400, 'invalid_password', 'Password must be at least 8 characters.');
  }
  return password;
}

function requiredPassword(password) {
  if (typeof password !== 'string' || password.length < 1 || password.length > 128) {
    throw new HttpError(400, 'invalid_password', 'Password is required.');
  }
  return password;
}

function allowedStudentEmail(email, env) {
  const domain = (env.STUDENT_EMAIL_DOMAIN || '').trim().toLowerCase();
  return domain.startsWith('@') && email.endsWith(domain);
}

function teacherAllowlist(env) {
  if (!env.TEACHER_ALLOWLIST) {
    throw new HttpError(503, 'teacher_allowlist_missing', 'Teacher registration is not configured.');
  }
  let emails;
  try {
    emails = JSON.parse(env.TEACHER_ALLOWLIST);
  } catch {
    throw new HttpError(503, 'teacher_allowlist_invalid', 'Teacher registration is not configured.');
  }
  if (!Array.isArray(emails) || emails.some((email) => typeof email !== 'string')) {
    throw new HttpError(503, 'teacher_allowlist_invalid', 'Teacher registration is not configured.');
  }
  return new Set(emails.map((email) => email.trim().toLowerCase()));
}

function emailIsAuthorizedTeacher(email, env) {
  return teacherAllowlist(env).has(email);
}

function getApiKey(env) {
  if (!getFirebaseProjectId(env) || !getFirebaseApiKey(env)) {
    throw new HttpError(503, 'firebase_not_configured', 'Firebase is not configured on the backend.');
  }
  return getFirebaseApiKey(env);
}

function getFirebaseProjectId(env) {
  return env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID;
}

function getFirebaseApiKey(env) {
  return env.FIREBASE_API_KEY || env.VITE_FIREBASE_API_KEY;
}

async function firebaseAuthRequest(method, payload, env) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/${method}?key=${encodeURIComponent(getApiKey(env))}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  const result = await response.json();
  if (!response.ok) {
    const providerCode = result.error?.message?.split(' : ')[0] || 'AUTH_REQUEST_FAILED';
    const clientMessage = {
      EMAIL_EXISTS: 'An account already exists. Sign in or use the registration recovery flow.',
      INVALID_EMAIL: 'Enter a valid email address.',
      WEAK_PASSWORD: 'Choose a stronger password.',
    }[providerCode] || 'Authentication could not be completed.';
    const status = ['INVALID_EMAIL', 'WEAK_PASSWORD'].includes(providerCode) ? 400 : 502;
    throw new HttpError(status, providerCode, clientMessage);
  }
  return result;
}

async function firebasePasswordSignIn(email, password, env) {
  return firebaseAuthRequest('accounts:signInWithPassword', {
    email,
    password,
    returnSecureToken: true,
  }, env);
}

async function firebasePasswordSignInOrReject(email, password, env, message) {
  try {
    return await firebasePasswordSignIn(email, password, env);
  } catch (error) {
    if (error instanceof HttpError && ['INVALID_LOGIN_CREDENTIALS', 'EMAIL_NOT_FOUND', 'INVALID_PASSWORD', 'USER_DISABLED'].includes(error.code)) {
      throw new HttpError(401, 'invalid_credentials', message);
    }
    throw error;
  }
}

async function firebaseUserLookup(idToken, env) {
  const result = await firebaseAuthRequest('accounts:lookup', { idToken }, env);
  return result.users?.[0] || null;
}

async function sendVerificationEmail(idToken, page, request, env, next = '') {
  const origin = new URL(request.url).origin;
  const url = new URL(page, origin);
  url.searchParams.set('verified', '1');
  const returnPath = safeReturnPath(next, origin);
  if (returnPath) url.searchParams.set('next', returnPath);
  return firebaseAuthRequest('accounts:sendOobCode', {
    requestType: 'VERIFY_EMAIL',
    idToken,
    continueUrl: url.href,
  }, env);
}

async function sendPasswordResetEmail(email, env) {
  return firebaseAuthRequest('accounts:sendOobCode', {
    requestType: 'PASSWORD_RESET',
    email,
  }, env);
}

async function deleteFirebaseUser(idToken, env) {
  return firebaseAuthRequest('accounts:delete', { idToken }, env);
}

function firebaseErrorIs(error, code) {
  return error instanceof HttpError && error.code === code;
}

function base64UrlEncode(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

function decodeJwtPart(value) {
  return JSON.parse(decoder.decode(base64UrlDecode(value)));
}

function encodeJwtPart(value) {
  return base64UrlEncode(encoder.encode(JSON.stringify(value)));
}

async function serviceAccount(env) {
  if (cachedServiceAccount) return cachedServiceAccount;
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new HttpError(503, 'service_account_missing', 'Trusted Firebase access is not configured.');
  }
  let account;
  try {
    account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  } catch {
    throw new HttpError(503, 'service_account_invalid', 'Trusted Firebase access is not configured.');
  }
  if (!account.client_email || !account.private_key || account.project_id !== getFirebaseProjectId(env)) {
    throw new HttpError(503, 'service_account_invalid', 'Trusted Firebase access is not configured.');
  }
  cachedServiceAccount = account;
  return account;
}

function pemToBytes(pem) {
  const encoded = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  return Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
}

async function signJwt(payload, env) {
  const account = await serviceAccount(env);
  const header = encodeJwtPart({
    alg: 'RS256',
    typ: 'JWT',
    ...(account.private_key_id ? { kid: account.private_key_id } : {}),
  });
  const body = encodeJwtPart(payload);
  const unsigned = `${header}.${body}`;
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToBytes(account.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    encoder.encode(unsigned),
  );
  return `${unsigned}.${base64UrlEncode(new Uint8Array(signature))}`;
}

async function customAuthToken(uid, claims, env) {
  const account = await serviceAccount(env);
  const now = Math.floor(Date.now() / 1000);
  return signJwt({
    iss: account.client_email,
    sub: account.client_email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now,
    exp: now + 60 * 60,
    uid,
    ...(claims ? { claims } : {}),
  }, env);
}

async function googleAccessToken(env) {
  const now = Date.now();
  if (cachedAccessToken && cachedAccessTokenExpiry - now > 60_000) {
    return cachedAccessToken;
  }
  const account = await serviceAccount(env);
  const issuedAt = Math.floor(now / 1000);
  const assertion = await signJwt({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token',
    iat: issuedAt,
    exp: issuedAt + 3600,
  }, env);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new HttpError(503, 'firestore_auth_failed', 'Trusted Firestore access is unavailable.');
  }
  cachedAccessToken = result.access_token;
  cachedAccessTokenExpiry = now + Number(result.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

function firestoreBase(env) {
  const projectId = getFirebaseProjectId(env);
  if (!projectId) {
    throw new HttpError(503, 'firebase_not_configured', 'Firebase is not configured on the backend.');
  }
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
}

function firestoreDocumentName(collection, id, env) {
  return `${firestoreBase(env)}/${collection}/${encodeURIComponent(id)}`;
}

function toFirestoreValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(toFirestoreValue) } };
  }
  return {
    mapValue: {
      fields: Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, toFirestoreValue(item)]),
      ),
    },
  };
}

function decodeFirestoreValue(value) {
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decodeFirestoreValue);
  if ('mapValue' in value) return decodeFirestoreFields(value.mapValue.fields || {});
  return undefined;
}

function decodeFirestoreFields(fields = {}) {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, decodeFirestoreValue(value)]),
  );
}

async function firestoreRequest(path, init, env) {
  const response = await fetch(`${firestoreBase(env)}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${await googleAccessToken(env)}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
  if (!response.ok) throw new FirestoreError(response.status);
  if (response.status === 204) return null;
  return response.json();
}

async function getDocument(collection, id, env) {
  const response = await fetch(firestoreDocumentName(collection, id, env), {
    headers: { Authorization: `Bearer ${await googleAccessToken(env)}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new FirestoreError(response.status);
  const document = await response.json();
  return {
    name: document.name,
    updateTime: document.updateTime,
    data: decodeFirestoreFields(document.fields),
  };
}

function firestoreDocument(collection, id, data, env) {
  return {
    name: firestoreDocumentName(collection, id, env),
    fields: Object.fromEntries(
      Object.entries(data).map(([key, value]) => [key, toFirestoreValue(value)]),
    ),
  };
}

async function commitWrites(writes, env) {
  return firestoreRequest(':commit', {
    method: 'POST',
    body: JSON.stringify({ writes }),
  }, env);
}

async function hashText(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function studentIndexId(studentId) {
  return hashText(`student-id:${studentId.toUpperCase()}`);
}

async function assertStudentRoster(studentId, email, env) {
  const roster = await getDocument('studentRoster', await studentIndexId(studentId), env);
  if (
    !roster
    || roster.data.active !== true
    || typeof roster.data.email !== 'string'
    || roster.data.email.trim().toLowerCase() !== email.toLowerCase()
  ) {
    throw new HttpError(403, 'student_not_authorized', 'Unable to register with these details. Contact the college office if you believe this is an error.');
  }
  return roster;
}

async function verifyFirebaseIdToken(token, env, { requireVerified = true } = {}) {
  if (!token || typeof token !== 'string' || token.length > 8192) {
    throw new HttpError(401, 'authentication_required', 'Sign in is required.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new HttpError(401, 'invalid_token', 'Sign in is required.');
  }
  let header;
  let payload;
  try {
    header = decodeJwtPart(parts[0]);
    payload = decodeJwtPart(parts[1]);
  } catch {
    throw new HttpError(401, 'invalid_token', 'Sign in is required.');
  }
  if (
    !header
    || typeof header !== 'object'
    || header.alg !== 'RS256'
    || typeof header.kid !== 'string'
    || !payload
    || typeof payload !== 'object'
  ) {
    throw new HttpError(401, 'invalid_token', 'Sign in is required.');
  }
  const projectId = getFirebaseProjectId(env);
  const now = Math.floor(Date.now() / 1000);
  if (
    !projectId
    || payload.aud !== projectId
    || payload.iss !== `https://securetoken.google.com/${projectId}`
    || typeof payload.sub !== 'string'
    || !payload.sub
    || !Number.isFinite(payload.exp)
    || !Number.isFinite(payload.iat)
    || payload.exp <= now
    || payload.iat > now + 60
    || (requireVerified && payload.email_verified !== true)
  ) {
    throw new HttpError(401, 'invalid_token', 'Sign in is required or email is not verified.');
  }

  const jwks = await getFirebaseJwks();
  const jwk = jwks.keys.find((key) => key.kid === header.kid);
  if (!jwk) throw new HttpError(401, 'invalid_token', 'Sign in is required.');
  const publicKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const verified = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    base64UrlDecode(parts[2]),
    encoder.encode(`${parts[0]}.${parts[1]}`),
  );
  if (!verified) throw new HttpError(401, 'invalid_token', 'Sign in is required.');
  return payload;
}

async function getFirebaseJwks() {
  if (cachedJwks && cachedJwksExpiry > Date.now()) return cachedJwks;
  const response = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  );
  if (!response.ok) throw new HttpError(503, 'token_validation_failed', 'Authentication is temporarily unavailable.');
  const jwks = await response.json();
  if (!Array.isArray(jwks.keys)) {
    throw new HttpError(503, 'token_validation_failed', 'Authentication is temporarily unavailable.');
  }
  cachedJwks = jwks;
  const cacheControl = response.headers.get('Cache-Control') || '';
  const maxAge = Number(cacheControl.match(/max-age=(\d+)/)?.[1] || 3600);
  cachedJwksExpiry = Date.now() + maxAge * 1000;
  return cachedJwks;
}

function bearerToken(request) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new HttpError(401, 'authentication_required', 'Sign in is required.');
  return match[1];
}

async function ipRateLimit(request, env, bucket) {
  if (!env.AUTH_RATE_LIMITER) {
    throw new HttpError(503, 'rate_limiter_missing', 'Authentication services are not configured.');
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const result = await env.AUTH_RATE_LIMITER.limit({ key: `${bucket}:${ip}` });
  if (!result.success) throw new HttpError(429, 'rate_limited', 'Too many attempts. Try again shortly.');
}

function authenticateStudentEmail(email, env) {
  if (!allowedStudentEmail(email, env)) {
    throw new HttpError(
      400,
      'registration_unavailable',
      'Unable to register with these details.',
      { operation: 'official_college_email_validation', code: 'student_email_domain_not_allowed' },
    );
  }
}

async function studentRegister(body, request, env) {
  let email;
  let studentId;
  let password;
  try {
    email = normalizeEmail(body.email);
    studentId = normalizeStudentId(body.studentId);
    password = validatePassword(body.password);
  } catch (error) {
    throw withDiagnostic(error, 'registration_input_validation');
  }
  authenticateStudentEmail(email, env);
  await assertStudentRoster(studentId, email, env);

  const indexId = await studentIndexId(studentId);
  let index;
  try {
    index = await getDocument('studentRegistrationIndex', indexId, env);
  } catch (error) {
    throw withDiagnostic(error, 'student_id_uniqueness_check');
  }
  if (index?.data.status === 'active') {
    throw new HttpError(
      409,
      'registration_unavailable',
      'Unable to register with these details.',
      { operation: 'student_id_uniqueness_check', code: 'student_id_already_registered' },
    );
  }

  let authUser;
  let isNewAccount = false;
  try {
    authUser = await firebaseAuthRequest('accounts:signUp', {
      email,
      password,
      returnSecureToken: true,
    }, env);
    isNewAccount = true;
  } catch (error) {
    if (firebaseErrorIs(error, 'EMAIL_EXISTS')) {
      try {
        authUser = await firebasePasswordSignIn(email, password, env);
      } catch (signInError) {
        throw new HttpError(
          409,
          'registration_unavailable',
          'Unable to register with these details.',
          {
            operation: 'firebase_existing_account_sign_in',
            code: typeof signInError.code === 'string' ? signInError.code : 'unknown_error',
            ...(Number.isInteger(signInError.status) ? { httpStatus: signInError.status } : {}),
          },
        );
      }
      let existingProfile;
      try {
        existingProfile = await getDocument('users', authUser.localId, env);
      } catch (profileError) {
        throw withDiagnostic(profileError, 'existing_student_profile_check');
      }
      if (existingProfile) {
        throw new HttpError(
          409,
          'registration_unavailable',
          'Unable to register with these details.',
          { operation: 'existing_student_profile_check', code: 'profile_already_exists' },
        );
      }
      let existingAccount;
      try {
        existingAccount = await firebaseUserLookup(authUser.idToken, env);
      } catch (lookupError) {
        throw withDiagnostic(lookupError, 'firebase_existing_account_lookup');
      }
      if (existingAccount?.emailVerified) {
        try {
          return {
            status: 'verified',
            customToken: await customAuthToken(authUser.localId, null, env),
          };
        } catch (error) {
          throw withDiagnostic(error, 'firebase_custom_token_creation');
        }
      }
    }
    if (!authUser) throw withDiagnostic(error, 'firebase_auth_account_creation');
  }

  let account;
  try {
    account = await firebaseUserLookup(authUser.idToken, env);
  } catch (error) {
    throw withDiagnostic(error, 'firebase_account_verification_status_check');
  }
  if (!account?.emailVerified) {
    try {
      await sendVerificationEmail(authUser.idToken, 'student-register.html', request, env, body.next);
    } catch (error) {
      if (isNewAccount) await deleteFirebaseUser(authUser.idToken, env);
      throw new HttpError(
        503,
        'verification_email_failed',
        'The verification email could not be sent. Please try again.',
        {
          operation: 'firebase_email_verification',
          code: typeof error.code === 'string' ? error.code : 'unknown_error',
          ...(Number.isInteger(error.status) ? { httpStatus: error.status } : {}),
        },
      );
    }
    return { status: 'verification-sent' };
  }

  return {
    status: 'verified',
    customToken: await customAuthToken(authUser.localId, null, env),
  };
}

async function studentVerifyRegistration(body, env) {
  const email = normalizeEmail(body.email);
  const studentId = normalizeStudentId(body.studentId);
  const password = requiredPassword(body.password);
  authenticateStudentEmail(email, env);

  const signIn = await firebasePasswordSignInOrReject(email, password, env, 'Unable to verify this registration.');
  const account = await firebaseUserLookup(signIn.idToken, env);
  if (!account?.emailVerified) {
    return { status: 'not-verified' };
  }
  await assertStudentRoster(studentId, email, env);
  const index = await getDocument('studentRegistrationIndex', await studentIndexId(studentId), env);
  const profile = await getDocument('users', signIn.localId, env);
  if (index?.data.status === 'active' || profile) {
    throw new HttpError(409, 'registration_unavailable', 'Unable to verify this registration.');
  }
  return { status: 'verified', customToken: await customAuthToken(signIn.localId, null, env) };
}

async function studentResend(body, request, env) {
  const email = normalizeEmail(body.email);
  const studentId = normalizeStudentId(body.studentId);
  const password = requiredPassword(body.password);
  authenticateStudentEmail(email, env);
  const signIn = await firebasePasswordSignInOrReject(email, password, env, 'Unable to resend verification for these details.');
  await assertStudentRoster(studentId, email, env);
  const profile = await getDocument('users', signIn.localId, env);
  if (profile) {
    throw new HttpError(400, 'registration_unavailable', 'Unable to resend verification for these details.');
  }
  const account = await firebaseUserLookup(signIn.idToken, env);
  if (account?.emailVerified) return { status: 'verified' };
  const index = await getDocument('studentRegistrationIndex', await studentIndexId(studentId), env);
  if (index?.data.status === 'active') {
    throw new HttpError(400, 'registration_unavailable', 'Unable to resend verification for these details.');
  }
  await sendVerificationEmail(signIn.idToken, 'student-register.html', request, env, body.next);
  return { status: 'verification-sent' };
}

function validateAcademicProgress(body) {
  const year = Number(body.year);
  const semester = Number(body.semester);
  const semesters = { 1: [1, 2], 2: [3, 4], 3: [5, 6], 4: [7, 8] };
  if (!Number.isInteger(year) || !Number.isInteger(semester) || !semesters[year]?.includes(semester)) {
    throw new HttpError(400, 'invalid_academic_details', 'Academic details are invalid.');
  }
  return { year, semester };
}

function validateAcademicDetails(body) {
  const fullName = requiredText(body.fullName, 'Full name', 120);
  const course = requiredText(body.course, 'Course', 20);
  const department = requiredText(body.department, 'Department', 80);
  const progress = validateAcademicProgress(body);
  if (!['B.Tech', 'M.Tech', 'MCA'].includes(course)) {
    throw new HttpError(400, 'invalid_academic_details', 'Academic details are invalid.');
  }
  return { fullName, course, department, ...progress };
}

async function studentLogin(body, env) {
  const studentId = normalizeStudentId(body.studentId);
  const password = requiredPassword(body.password);
  const index = await getDocument('studentRegistrationIndex', await studentIndexId(studentId), env);
  if (!index || index.data.status !== 'active') {
    throw new HttpError(401, 'invalid_credentials', 'Student ID or password is incorrect, or email is not verified.');
  }

  await assertStudentRoster(studentId, index.data.email, env);
  const signIn = await firebasePasswordSignInOrReject(index.data.email, password, env, 'Student ID or password is incorrect, or email is not verified.');
  if (signIn.localId !== index.data.uid) {
    throw new HttpError(401, 'invalid_credentials', 'Student ID or password is incorrect, or email is not verified.');
  }
  const account = await firebaseUserLookup(signIn.idToken, env);
  const profile = await getDocument('users', signIn.localId, env);
  if (
    !account?.emailVerified
    || account.email?.toLowerCase() !== index.data.email
    || profile?.data.role !== 'student'
    || profile.data.email !== index.data.email
  ) {
    throw new HttpError(401, 'invalid_credentials', 'Student ID or password is incorrect, or email is not verified.');
  }
  return {
    customToken: await customAuthToken(signIn.localId, { role: 'student' }, env),
  };
}

async function studentPasswordReset(body, env) {
  const studentId = normalizeStudentId(body.studentId);
  const index = await getDocument('studentRegistrationIndex', await studentIndexId(studentId), env);
  if (index?.data.status === 'active') {
    try {
      await sendPasswordResetEmail(index.data.email, env);
    } catch (error) {
      if (!firebaseErrorIs(error, 'EMAIL_NOT_FOUND')) throw error;
    }
  }
  return { message: 'If the Student ID is registered, a password reset email will be sent.' };
}

function teacherIsOnAllowlist(email, env) {
  return emailIsAuthorizedTeacher(email, env);
}

async function savePendingTeacher(uid, email, body, env) {
  const existing = await getDocument('pendingTeachers', uid, env);
  const now = new Date();
  const data = {
    uid,
    email,
    fullName: requiredText(body.fullName, 'Full name', 120),
    department: typeof body.department === 'string' ? body.department.trim().slice(0, 80) : '',
    createdAt: existing?.data.createdAt || now,
    expiresAt: new Date(now.getTime() + 72 * 60 * 60 * 1000),
  };
  if (existing) {
    await commitWrites([{
      update: firestoreDocument('pendingTeachers', uid, data, env),
      currentDocument: { updateTime: existing.updateTime },
    }], env);
  } else {
    await commitWrites([{
      update: firestoreDocument('pendingTeachers', uid, data, env),
      currentDocument: { exists: false },
    }], env);
  }
}

async function completeTeacher(uid, email, env) {
  const pending = await getDocument('pendingTeachers', uid, env);
  const existingProfile = await getDocument('users', uid, env);
  if (existingProfile?.data.role && existingProfile.data.role !== 'teacher') {
    throw new HttpError(409, 'registration_unavailable', 'Unable to complete teacher registration.');
  }
  const profileData = {
    uid,
    email,
    emailVerified: true,
    role: 'teacher',
    fullName: pending?.data.fullName || existingProfile?.data.fullName,
    department: pending?.data.department || existingProfile?.data.department || '',
    createdAt: existingProfile?.data.createdAt || new Date(),
    updatedAt: new Date(),
  };
  if (!profileData.fullName) {
    throw new HttpError(409, 'registration_unavailable', 'Unable to complete teacher registration.');
  }
  const writes = [{
    update: firestoreDocument('users', uid, profileData, env),
    currentDocument: existingProfile
      ? { updateTime: existingProfile.updateTime }
      : { exists: false },
  }];
  if (pending) {
    writes.push({
      delete: pending.name,
      currentDocument: { updateTime: pending.updateTime },
    });
  }
  try {
    await commitWrites(writes, env);
  } catch (error) {
    if (error instanceof FirestoreError && error.status === 409) {
      const current = await getDocument('users', uid, env);
      if (current?.data.role === 'teacher' && current.data.email === email) {
        return { role: 'teacher', customToken: await customAuthToken(uid, { role: 'teacher' }, env) };
      }
    }
    throw error;
  }
  return { role: 'teacher', customToken: await customAuthToken(uid, { role: 'teacher' }, env) };
}

async function teacherRegister(body, request, env) {
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  const fullName = requiredText(body.fullName, 'Full name', 120);
  const department = typeof body.department === 'string' ? body.department.trim().slice(0, 80) : '';

  if (!teacherIsOnAllowlist(email, env)) {
    return {
      status: 'request-received',
      message: 'If this address is eligible, a verification link will be sent. Verify it and submit the same details here to finish registration.',
    };
  }

  let authUser;
  let isNewAccount = false;
  try {
    authUser = await firebaseAuthRequest('accounts:signUp', {
      email,
      password,
      returnSecureToken: true,
    }, env);
    isNewAccount = true;
  } catch (error) {
    if (!firebaseErrorIs(error, 'EMAIL_EXISTS')) {
      throw new HttpError(400, 'registration_unavailable', 'Unable to register with these details.');
    }
    authUser = await firebasePasswordSignInOrReject(email, password, env, 'Unable to register with these details.');
  }

  const account = await firebaseUserLookup(authUser.idToken, env);
  const existingProfile = await getDocument('users', authUser.localId, env);
  if (existingProfile && existingProfile.data.role !== 'teacher') {
    throw new HttpError(409, 'registration_unavailable', 'Unable to register with these details.');
  }
  try {
    await savePendingTeacher(authUser.localId, email, { fullName, department }, env);
  } catch (error) {
    if (isNewAccount) await deleteFirebaseUser(authUser.idToken, env);
    throw error;
  }
  if (!account?.emailVerified) {
    try {
      await sendVerificationEmail(authUser.idToken, 'teacher-register.html', request, env, body.next);
    } catch (error) {
      if (isNewAccount) {
        const pending = await getDocument('pendingTeachers', authUser.localId, env);
        if (pending) {
          await commitWrites([{
            delete: pending.name,
            currentDocument: { updateTime: pending.updateTime },
          }], env);
        }
        await deleteFirebaseUser(authUser.idToken, env);
      }
      throw new HttpError(503, 'verification_email_failed', 'The verification email could not be sent. Please try again.');
    }
    return {
      status: 'request-received',
      message: 'If this address is eligible, a verification link will be sent. Verify it and submit the same details here to finish registration.',
    };
  }

  const completion = await completeTeacher(authUser.localId, email, env);
  return { body: { customToken: completion.customToken } };
}

async function teacherLogin(body, env) {
  const email = normalizeEmail(body.email);
  const password = requiredPassword(body.password);
  const signIn = await firebasePasswordSignInOrReject(email, password, env, 'Email or password is incorrect, or the account is not authorized.');
  const account = await firebaseUserLookup(signIn.idToken, env);
  const profile = await getDocument('users', signIn.localId, env);
  if (
    !account?.emailVerified
    || account.email?.toLowerCase() !== email
    || profile?.data.role !== 'teacher'
    || profile.data.email !== email
    || !teacherIsOnAllowlist(email, env)
  ) {
    throw new HttpError(401, 'invalid_credentials', 'Email or password is incorrect, or the account is not authorized.');
  }
  return { customToken: await customAuthToken(signIn.localId, { role: 'teacher' }, env) };
}

async function teacherPasswordReset(body, env) {
  const email = normalizeEmail(body.email);
  const shouldSend = teacherIsOnAllowlist(email, env);
  if (shouldSend) {
    try {
      await sendPasswordResetEmail(email, env);
    } catch (error) {
      if (!firebaseErrorIs(error, 'EMAIL_NOT_FOUND')) throw error;
    }
  }
  return { message: 'If the teacher account is eligible, a password reset email will be sent.' };
}

function validateGuestApplication(body) {
  const fullName = requiredText(body.fullName, 'Full name', 120);
  const email = normalizeEmail(body.email);
  const mobile = requiredText(body.mobile, 'Mobile number', 30);
  const purpose = requiredText(body.purpose, 'Purpose of visit', 500);
  if (!/^[+0-9() .-]{7,30}$/.test(mobile)) {
    throw new HttpError(400, 'invalid_guest_details', 'Mobile number is invalid.');
  }
  const durationDays = Number(body.durationDays);
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 5) {
    throw new HttpError(400, 'invalid_guest_details', 'Access duration is invalid.');
  }
  return { fullName, email, mobile, purpose, durationDays };
}

async function guestApplication(body, request, env) {
  const guest = validateGuestApplication(body);
  const ticket = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));
  const id = await hashText(`guest-application:${ticket}`);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
  await commitWrites([{
    update: firestoreDocument('pendingGuestApplications', id, {
      ...guest,
      createdAt: now,
      expiresAt,
    }, env),
    currentDocument: { exists: false },
  }], env);
  return { applicationTicket: ticket };
}

async function completeGuest(body, request, env) {
  const claims = await verifyFirebaseIdToken(bearerToken(request), env);
  const email = normalizeEmail(claims.email);
  const ticket = requiredText(body.applicationTicket, 'Application ticket', 128);
  const applicationId = await hashText(`guest-application:${ticket}`);
  const application = await getDocument('pendingGuestApplications', applicationId, env);
  if (
    !application
    || application.data.email !== email
    || Date.parse(application.data.expiresAt) <= Date.now()
  ) {
    throw new HttpError(400, 'guest_application_expired', 'This guest registration link has expired. Please start again.');
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + application.data.durationDays * 24 * 60 * 60 * 1000);
  const deleteAfter = new Date(expiresAt.getTime() + 24 * 60 * 60 * 1000);
  const userProfile = await getDocument('users', claims.sub, env);
  if (userProfile && userProfile.data.role !== 'guest') {
    throw new HttpError(409, 'guest_application_invalid', 'This account cannot be used for guest access.');
  }
  const existingVisit = await getDocument('guestVisits', claims.sub, env);
  if (existingVisit && Date.parse(existingVisit.data.expiresAt) > now.getTime()) {
    throw new HttpError(409, 'guest_access_active', 'This account already has an active guest visit.');
  }

  const guestProfile = {
    uid: claims.sub,
    email,
    emailVerified: true,
    role: 'guest',
    fullName: application.data.fullName,
    mobile: application.data.mobile,
    purpose: application.data.purpose,
    durationDays: application.data.durationDays,
    createdAt: now,
    expiresAt,
    deleteAfter,
  };
  const writes = [
    {
      update: firestoreDocument('users', claims.sub, {
        uid: claims.sub,
        email,
        emailVerified: true,
        role: 'guest',
        createdAt: userProfile?.data.createdAt
          ? new Date(userProfile.data.createdAt)
          : now,
        updatedAt: now,
      }, env),
      currentDocument: userProfile
        ? { updateTime: userProfile.updateTime }
        : { exists: false },
    },
    {
      update: firestoreDocument('guestVisits', claims.sub, guestProfile, env),
      currentDocument: existingVisit
        ? { updateTime: existingVisit.updateTime }
        : { exists: false },
    },
    {
      delete: application.name,
      currentDocument: { updateTime: application.updateTime },
    },
  ];
  try {
    await commitWrites(writes, env);
  } catch (error) {
    if (error instanceof FirestoreError && error.status === 409) {
      throw new HttpError(409, 'guest_application_invalid', 'Guest registration could not be completed. Please try again.');
    }
    throw error;
  }
  return authorizedSessionResponse(claims.sub, 'guest', env);
}

function sessionSecret(env) {
  if (!env.SESSION_SIGNING_SECRET || env.SESSION_SIGNING_SECRET.length < 32) {
    throw new HttpError(503, 'session_secret_missing', 'Session security is not configured.');
  }
  return env.SESSION_SIGNING_SECRET;
}

async function hmacKey(env) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(sessionSecret(env)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function makeSessionCookie(uid, role, env, expiresAt = null) {
  const now = Math.floor(Date.now() / 1000);
  const guestExpiry = expiresAt ? Math.floor(Date.parse(expiresAt) / 1000) : null;
  const tokenExpiry = Math.min(now + SESSION_LIFETIME_SECONDS, guestExpiry || Infinity);
  const payload = encodeJwtPart({ uid, role, exp: tokenExpiry });
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(env),
    encoder.encode(payload),
  );
  const token = `${payload}.${base64UrlEncode(new Uint8Array(signature))}`;
  const maxAge = Math.max(0, tokenExpiry - now);
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function requestCookie(request, name) {
  const cookies = request.headers.get('Cookie') || '';
  const cookie = cookies.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  return cookie ? cookie.slice(name.length + 1) : '';
}

async function profileForSession(uid, env) {
  const profile = await getDocument('users', uid, env);
  if (!profile?.data.emailVerified || !['student', 'teacher', 'guest'].includes(profile.data.role)) {
    return null;
  }
  if (typeof profile.data.email !== 'string') return null;
  if (profile.data.role === 'student') {
    if (!allowedStudentEmail(profile.data.email, env) || !profile.data.studentId) return null;
    try {
      await assertStudentRoster(profile.data.studentId, profile.data.email, env);
    } catch (error) {
      if (error instanceof HttpError && error.code === 'student_not_authorized') return null;
      throw error;
    }
  }
  if (profile.data.role === 'teacher' && !teacherIsOnAllowlist(profile.data.email, env)) return null;

  let guestExpiresAt;
  if (profile.data.role === 'guest') {
    const visit = await getDocument('guestVisits', uid, env);
    const expiry = Date.parse(visit?.data.expiresAt);
    if (!visit || !Number.isFinite(expiry) || expiry <= Date.now()) return null;
    guestExpiresAt = visit.data.expiresAt;
  }
  return { role: profile.data.role, email: profile.data.email, guestExpiresAt };
}

async function readSession(request, env) {
  const token = requestCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  let payload;
  try {
    payload = decodeJwtPart(parts[0]);
  } catch {
    return null;
  }
  if (
    !payload
    || typeof payload !== 'object'
    || typeof payload.uid !== 'string'
    || !payload.uid
    || typeof payload.role !== 'string'
    || !Number.isFinite(payload.exp)
    || payload.exp <= Math.floor(Date.now() / 1000)
  ) return null;
  let signatureValid;
  try {
    signatureValid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(env),
      base64UrlDecode(parts[1]),
      encoder.encode(parts[0]),
    );
  } catch {
    return null;
  }
  if (!signatureValid) return null;
  const profile = await profileForSession(payload.uid, env);
  if (!profile || profile.role !== payload.role) return null;
  return { uid: payload.uid, ...profile };
}

async function authorizedSessionResponse(uid, role, env, customToken = null) {
  const profile = await profileForSession(uid, env);
  if (!profile || profile.role !== role) {
    throw new HttpError(403, 'access_denied', 'This account is not authorized.');
  }
  const expiresAt = profile.guestExpiresAt || null;
  const cookie = await makeSessionCookie(uid, role, env, expiresAt);
  return {
    body: { role, ...(customToken ? { customToken } : {}) },
    headers: { 'Set-Cookie': cookie },
  };
}

async function completeStudent(body, request, env) {
  const claims = await verifyFirebaseIdToken(bearerToken(request), env);
  const email = normalizeEmail(claims.email);
  authenticateStudentEmail(email, env);
  const studentId = normalizeStudentId(body.studentId);
  await assertStudentRoster(studentId, email, env);
  const academic = validateAcademicDetails(body);
  const existingProfile = await getDocument('users', claims.sub, env);
  if (existingProfile) {
    if (
      existingProfile.data.role === 'student'
      && existingProfile.data.studentId === studentId
      && existingProfile.data.email === email
    ) {
      return authorizedSessionResponse(claims.sub, 'student', env);
    }
    throw new HttpError(409, 'profile_exists', 'This account already has a profile.');
  }
  const indexId = await studentIndexId(studentId);
  const existingIndex = await getDocument('studentRegistrationIndex', indexId, env);
  if (existingIndex) {
    throw new HttpError(409, 'student_id_unavailable', 'This Student ID is already registered.');
  }
  const now = new Date();
  const profile = {
    uid: claims.sub,
    email,
    emailVerified: true,
    role: 'student',
    studentId,
    ...academic,
    createdAt: now,
    updatedAt: now,
  };
  const indexData = {
    uid: claims.sub,
    email,
    studentId,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  const writes = [
    {
      update: firestoreDocument('studentRegistrationIndex', indexId, indexData, env),
      currentDocument: { exists: false },
    },
    {
      update: firestoreDocument('users', claims.sub, profile, env),
      currentDocument: { exists: false },
    },
  ];
  try {
    await commitWrites(writes, env);
  } catch (error) {
    if (error instanceof FirestoreError && error.status === 409) {
      const completedProfile = await getDocument('users', claims.sub, env);
      const completedIndex = await getDocument('studentRegistrationIndex', indexId, env);
      if (
        completedProfile?.data.role === 'student'
        && completedProfile.data.studentId === studentId
        && completedProfile.data.email === email
        && completedIndex?.data.status === 'active'
        && completedIndex.data.uid === claims.sub
      ) {
        return authorizedSessionResponse(claims.sub, 'student', env);
      }
      throw new HttpError(409, 'student_id_unavailable', 'This Student ID is already registered.');
    }
    throw error;
  }
  return authorizedSessionResponse(claims.sub, 'student', env);
}

async function requireStudentProfile(claims, env) {
  const email = typeof claims.email === 'string' ? claims.email.toLowerCase() : '';
  const profile = await getDocument('users', claims.sub, env);
  if (
    !email
    || !profile
    || profile.data.role !== 'student'
    || profile.data.emailVerified !== true
    || profile.data.email !== email
    || !profile.data.studentId
  ) {
    throw new HttpError(403, 'student_account_required', 'A verified student account is required.');
  }
  await assertStudentRoster(profile.data.studentId, email, env);
  return profile;
}

async function studentAcademicProfile(request, env) {
  const claims = await verifyFirebaseIdToken(bearerToken(request), env);
  const profile = await requireStudentProfile(claims, env);
  return { year: profile.data.year, semester: profile.data.semester };
}

async function updateStudentAcademicProgress(body, request, env) {
  const claims = await verifyFirebaseIdToken(bearerToken(request), env);
  const profile = await requireStudentProfile(claims, env);
  const progress = validateAcademicProgress(body);
  try {
    await commitWrites([{
      update: firestoreDocument('users', claims.sub, {
        ...progress,
        updatedAt: new Date(),
      }, env),
      updateMask: { fieldPaths: ['year', 'semester', 'updatedAt'] },
      currentDocument: { updateTime: profile.updateTime },
    }], env);
  } catch (error) {
    if (error instanceof FirestoreError && error.status === 409) {
      throw new HttpError(409, 'profile_changed', 'Your profile changed. Reload and try again.');
    }
    throw error;
  }
  return progress;
}

async function issueSession(request, env) {
  const claims = await verifyFirebaseIdToken(bearerToken(request), env);
  const result = await profileForSession(claims.sub, env);
  if (
    !result
    || typeof claims.email !== 'string'
    || claims.email.toLowerCase() !== result.email
  ) {
    throw new HttpError(403, 'access_denied', 'This account is not authorized.');
  }
  const cookie = await makeSessionCookie(claims.sub, result.role, env, result.guestExpiresAt);
  return { body: { role: result.role }, headers: { 'Set-Cookie': cookie } };
}

async function routeApi(request, env) {
  const url = new URL(request.url);
  const method = request.method;
  const body = method === 'POST' && url.pathname !== '/api/logout'
    ? await readJson(request)
    : {};

  if (url.pathname === '/api/student/register' && method === 'POST') {
    await ipRateLimit(request, env, 'student-register');
    return { body: await studentRegister(body, request, env) };
  }
  if (url.pathname === '/api/student/verify-registration' && method === 'POST') {
    await ipRateLimit(request, env, 'student-verify');
    return { body: await studentVerifyRegistration(body, env) };
  }
  if (url.pathname === '/api/student/resend' && method === 'POST') {
    await ipRateLimit(request, env, 'student-resend');
    return { body: await studentResend(body, request, env) };
  }
  if (url.pathname === '/api/student/complete' && method === 'POST') {
    await ipRateLimit(request, env, 'student-complete');
    return await completeStudent(body, request, env);
  }
  if (url.pathname === '/api/student/academic-profile' && method === 'POST') {
    await ipRateLimit(request, env, 'student-academic-profile');
    return { body: await studentAcademicProfile(request, env) };
  }
  if (url.pathname === '/api/student/academic-update' && method === 'POST') {
    await ipRateLimit(request, env, 'student-academic-update');
    return { body: await updateStudentAcademicProgress(body, request, env) };
  }
  if (url.pathname === '/api/student/login' && method === 'POST') {
    await ipRateLimit(request, env, 'student-login');
    return { body: await studentLogin(body, env) };
  }
  if (url.pathname === '/api/student/password-reset' && method === 'POST') {
    await ipRateLimit(request, env, 'student-reset');
    return { body: await studentPasswordReset(body, env) };
  }
  if (url.pathname === '/api/teacher/register' && method === 'POST') {
    await ipRateLimit(request, env, 'teacher-register');
    return await teacherRegister(body, request, env);
  }
  if (url.pathname === '/api/teacher/login' && method === 'POST') {
    await ipRateLimit(request, env, 'teacher-login');
    return { body: await teacherLogin(body, env) };
  }
  if (url.pathname === '/api/teacher/password-reset' && method === 'POST') {
    await ipRateLimit(request, env, 'teacher-reset');
    return { body: await teacherPasswordReset(body, env) };
  }
  if (url.pathname === '/api/guest/application' && method === 'POST') {
    await ipRateLimit(request, env, 'guest-application');
    return { body: await guestApplication(body, request, env) };
  }
  if (url.pathname === '/api/guest/complete' && method === 'POST') {
    await ipRateLimit(request, env, 'guest-complete');
    return await completeGuest(body, request, env);
  }
  if (url.pathname === '/api/session' && method === 'POST') {
    return await issueSession(request, env);
  }
  if (url.pathname === '/api/logout' && method === 'POST') {
    return {
      body: { signedOut: true },
      headers: {
        'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
      },
    };
  }
  throw new HttpError(404, 'not_found', 'Endpoint not found.');
}

async function handleApi(request, env) {
  let headers = {};
  try {
    headers = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    const result = await routeApi(request, env);
    return jsonResponse(request, env, result.body ?? result, 200, result.headers || {});
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.code === 'origin_not_allowed') {
        return new Response(JSON.stringify({ error: error.message, code: error.code }), {
          status: error.status,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      return jsonResponse(
        request,
        env,
        { error: error.message, code: error.code, ...localDiagnostic(request, error) },
        error.status,
        headers,
      );
    }
    if (error instanceof FirestoreError) {
      console.error('Firestore operation failed', error.status);
      return jsonResponse(
        request,
        env,
        {
          error: 'A trusted data operation failed.',
          code: 'firestore_error',
          ...localDiagnostic(request, error),
        },
        error.status === 409 ? 409 : 503,
        headers,
      );
    }
    console.error('Authentication Worker request failed.');
    return jsonResponse(
      request,
      env,
      { error: 'Authentication service is temporarily unavailable.', code: 'internal_error' },
      500,
      headers,
    );
  }
}

function unauthorizedRedirect(request) {
  const url = new URL('/signin.html', request.url);
  const next = new URL(request.url).pathname + new URL(request.url).search;
  url.searchParams.set('next', next);
  url.searchParams.set('reason', 'authentication-required');
  return Response.redirect(url, 302);
}

function normalizedPagePath(pathname) {
  let decoded = pathname;
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
    decoded = new URL(decoded, 'https://assets.invalid').pathname;
  } catch {
    decoded = pathname;
  }
  return decoded.replace(/\/+/g, '/').replace(/\/+$/, '') || '/';
}

async function cleanExpiredDocuments(collection, field, now, env) {
  const query = {
    structuredQuery: {
      from: [{ collectionId: collection }],
      where: {
        fieldFilter: {
          field: { fieldPath: field },
          op: 'LESS_THAN',
          value: toFirestoreValue(now),
        },
      },
      limit: 100,
    },
  };
  const result = await firestoreRequest(':runQuery', {
    method: 'POST',
    body: JSON.stringify(query),
  }, env);
  const documents = result
    .map((item) => item.document)
    .filter(Boolean);
  for (const document of documents) {
    if (collection === 'guestVisits') {
      const uid = document.name.split('/').pop();
      const profile = await getDocument('users', uid, env);
      if (profile?.data.role === 'guest') {
        await commitWrites([{
          delete: profile.name,
          currentDocument: { updateTime: profile.updateTime },
        }], env);
      }
    }
    await commitWrites([{
      delete: document.name,
      currentDocument: { updateTime: document.updateTime },
    }], env);
  }
}

async function cleanupExpiredData(env) {
  const now = new Date();
  await cleanExpiredDocuments('pendingGuestApplications', 'expiresAt', now, env);
  await cleanExpiredDocuments('guestVisits', 'deleteAfter', now, env);
  await cleanExpiredDocuments('pendingTeachers', 'expiresAt', now, env);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env);
    const pagePath = normalizedPagePath(url.pathname);
    const isProtectedPage = protectedPages.has(pagePath);
    if (isProtectedPage) {
      let session;
      try {
        session = await readSession(request, env);
      } catch (error) {
        console.error('Map access check failed.');
        return new Response('Access control is temporarily unavailable.', { status: 503 });
      }
      if (!session) return unauthorizedRedirect(request);
      if (studentOnlyPages.has(pagePath) && session.role !== 'student') {
        return new Response('A student account is required to view this page.', {
          status: 403,
          headers: {
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    }
    if (!env.ASSETS) {
      return new Response('Static assets are not configured.', { status: 503 });
    }
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('X-Frame-Options', 'DENY');
    headers.set(
      'Cache-Control',
      isProtectedPage || authPages.has(pagePath) || url.pathname.endsWith('.html')
        ? 'no-store'
        : 'public, max-age=3600',
    );
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },

  async scheduled(_controller, env) {
    await cleanupExpiredData(env);
  },
};

export { normalizeStudentId, validateAcademicProgress, normalizedPagePath };
