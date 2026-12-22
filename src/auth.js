import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, EMAIL_DOMAIN } from './config.js';

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = (selector) => document.querySelector(selector);
const pageUrl = (page) => new URL(page, location.href).href;
const isCollegeEmail = (email) => new RegExp(`^[^@\\s]+${EMAIL_DOMAIN.replaceAll('.', '\\.')}$`, 'i').test(email);

const departments = {
  'B.Tech': ['Computer Science Engineering', 'CSE (Artificial Intelligence)', 'CSE (Cyber Security)', 'AI and Data Science', 'Civil Engineering', 'Electrical and Electronics Engineering', 'Electronics and Communication Engineering', 'Electronics and Communication Engineering (VLSI)', 'Mechanical Engineering'],
  'M.Tech': ['AI and Data Science', 'Cyber Security'],
};

function message(text, type = 'error') {
  const box = $('#auth-message');
  if (!box) return;
  box.textContent = text;
  box.dataset.type = type;
  box.hidden = !text;
}

function setDepartments(form, selected = '') {
  const course = form.elements.course;
  const field = form.elements.department;
  if (!course || !field) return;
  const list = departments[course.value] || [];
  field.replaceChildren(new Option(course.value === 'MCA' ? 'Not applicable for MCA' : list.length ? 'Select department' : 'Select course first', ''), ...list.map((d) => new Option(d, d)));
  field.disabled = !list.length;
  field.required = Boolean(list.length);
  field.value = list.includes(selected) ? selected : '';
}

// Disable the button while a request runs, and always report failures.
async function submit(form, task) {
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  message('');
  try {
    await task(Object.fromEntries(new FormData(form)));
  } catch (error) {
    message(error.message || 'Something went wrong. Try again.');
  } finally {
    button.disabled = false;
  }
}

const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

function updateNavButton(user) {
  const name = user?.user_metadata?.name?.trim() || '';
  document.querySelectorAll('[data-account]').forEach((link) => {
    link.href = user ? 'profile.html' : 'login.html';
    link.textContent = user ? name.split(/\s+/)[0] || 'Account' : 'Sign in';
    link.setAttribute('aria-label', user ? 'Open your account' : 'Sign in');
  });
}

document.querySelectorAll('[data-toggle-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = button.parentElement.querySelector('input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.textContent = show ? 'Hide' : 'Show';
  });
});

const loginForm = $('#login-form');
const registerForm = $('#register-form');
const resetForm = $('#reset-form');
const profileForm = $('#profile-form');

registerForm?.elements.course.addEventListener('change', () => setDepartments(registerForm));
profileForm?.elements.course.addEventListener('change', () => setDepartments(profileForm));

if (!supabase) {
  [loginForm, registerForm].forEach((form) => {
    if (!form) return;
    form.addEventListener('submit', (event) => event.preventDefault());
    form.querySelector('[type="submit"]').disabled = true;
    message('Accounts are not switched on yet. The database still needs to be connected.');
  });
  if (profileForm) location.replace('login.html');
} else {
  start();
}

async function start() {
  const recovering = location.hash.includes('type=recovery');
  supabase.auth.onAuthStateChange((event, session) => {
    updateNavButton(session?.user);
    if (event === 'PASSWORD_RECOVERY' && resetForm) {
      loginForm.hidden = true;
      resetForm.hidden = false;
    }
  });
  const { data: { session } } = await supabase.auth.getSession();
  updateNavButton(session?.user);

  if (session && !recovering && (loginForm || registerForm)) location.replace('profile.html');

  loginForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(loginForm, async ({ email, password }) => {
      if (!isCollegeEmail(email.trim())) throw new Error(`Use your college email ending in ${EMAIL_DOMAIN}.`);
      check(await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }));
      location.assign('profile.html');
    });
  });

  $('#forgot-password')?.addEventListener('click', async () => {
    const email = loginForm.elements.email.value.trim().toLowerCase();
    if (!isCollegeEmail(email)) return message('Type your college email above, then choose "Forgot password".');
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: pageUrl('login.html') });
    message(error ? error.message : 'If that account exists, a reset link is on its way to your inbox.', error ? 'error' : 'success');
  });

  resetForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(resetForm, async ({ password }) => {
      check(await supabase.auth.updateUser({ password }));
      location.assign('profile.html');
    });
  });

  registerForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(registerForm, async (values) => {
      const email = values.email.trim().toLowerCase();
      if (!isCollegeEmail(email)) throw new Error(`Only college emails ending in ${EMAIL_DOMAIN} can register.`);
      if (!values.name.trim()) throw new Error('Enter your full name.');
      if (values.password !== values.confirm) throw new Error('The two passwords do not match.');
      const data = check(await supabase.auth.signUp({
        email,
        password: values.password,
        options: {
          emailRedirectTo: pageUrl('login.html'),
          data: {
            name: values.name.trim(), student_id: values.studentId.trim(), course: values.course,
            department: values.department || '', year: values.year, semester: values.semester,
          },
        },
      }));
      if (data.session) return location.assign('profile.html');
      registerForm.reset();
      setDepartments(registerForm);
      message(`Check ${email} and open the confirmation link to finish creating your account.`, 'success');
    });
  });

  if (profileForm) {
    if (!session) return location.replace('login.html');
    await loadProfile(session.user);
  }
}

async function loadProfile(user) {
  let profile;
  try {
    profile = check(await supabase.from('profiles').select('*').eq('id', user.id).single());
  } catch (error) {
    $('#profile-page-content').hidden = false;
    $('#profile-view').hidden = true;
    message(`Could not load your profile: ${error.message}`);
    return;
  }
  const view = $('#profile-view');
  const render = () => {
    document.querySelectorAll('[data-profile-value]').forEach((el) => {
      const value = profile[el.dataset.profileValue] || '';
      el.textContent = value;
      el.parentElement.hidden = !value;
    });
    const image = $('#profile-photo-view');
    const initial = $('#profile-photo-view-initial');
    image.hidden = !profile.photo;
    if (profile.photo) image.src = profile.photo;
    initial.hidden = Boolean(profile.photo);
    initial.textContent = [...profile.name][0]?.toUpperCase() || '';
  };
  let photo = null;
  const fill = () => {
    photo = null;
    ['name', 'student_id', 'course', 'year', 'semester'].forEach((key) => {
      profileForm.elements[key].value = profile[key] || '';
    });
    setDepartments(profileForm, profile.department);
    profileForm.querySelector('#profile-photo-input').value = '';
  };
  const showForm = (editing) => {
    fill();
    message('');
    profileForm.hidden = !editing;
    view.hidden = editing;
  };

  render();
  $('#profile-page-content').hidden = false;
  $('#profile-edit-button').addEventListener('click', () => showForm(true));
  $('#profile-cancel-button').addEventListener('click', () => showForm(false));

  $('#profile-photo-input').addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 140 * 1024) {
      event.target.value = '';
      return message('Choose an image smaller than 140 KB.');
    }
    const reader = new FileReader();
    reader.onload = () => { photo = reader.result; message(''); };
    reader.readAsDataURL(file);
  });

  profileForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(profileForm, async (values) => {
      const changes = {
        name: values.name.trim(), student_id: values.student_id.trim(), course: values.course || null,
        department: values.department || null, year: values.year, semester: values.semester,
        ...(photo && { photo }),
      };
      profile = check(await supabase.from('profiles').update(changes).eq('id', user.id).select().single());
      await supabase.auth.updateUser({ data: { name: profile.name } });
      render();
      showForm(false);
      message('Profile saved.', 'success');
    });
  });

  $('#profile-logout-button').addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return message(error.message);
    location.assign('login.html');
  });
}
