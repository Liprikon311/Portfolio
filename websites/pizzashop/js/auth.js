// Модальное окно входа и регистрации. Без отправки на сервер: только проверки полей.

const authModal = document.getElementById('auth'),
  authTitle = document.getElementById('auth-title'),
  authTabs = authModal.querySelectorAll('.auth-tab'),
  loginForm = document.getElementById('login-form'),
  registerForm = document.getElementById('register-form'),
  registerPassword = document.getElementById('register-password');

const TITLES = { login: 'Вход в аккаунт', register: 'Создать аккаунт' };

// Первые две цифры номера (после +998), которые выделены операторам связи
const OPERATOR_CODES = ['33', '50', '55', '77', '88', '90', '91', '93', '94', '95', '97', '98', '99'];


// Начало правил проверки

const LETTERS = 'A-Za-zА-Яа-яЁё';

const isPhone = value => {
  const digits = value.replace(/\D/g, '').replace(/^998/, '');
  return digits.length === 9 && OPERATOR_CODES.includes(digits.slice(0, 2));
};

const isEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

const rules = {
  name: value => {
    const name = value.trim();
    if (!name) return 'Введите имя';
    if (name.length < 2) return 'Имя должно быть не короче 2 символов';
    if (name.length > 40) return 'Имя не должно быть длиннее 40 символов';
    if (!new RegExp(`^[${LETTERS}]+([ -][${LETTERS}]+)*$`).test(name)) return 'Только буквы, один пробел или дефис между словами';
    return '';
  },

  phone: value => {
    if (!value.trim()) return 'Введите номер телефона';
    return isPhone(value) ? '' : 'Введите номер полностью: +998 XX XXX XX XX';
  },

  email: value => {
    const email = value.trim();
    if (!email) return 'Введите email';
    return isEmail(email) ? '' : 'Некорректный email, например name@example.com';
  },

  identifier: value => {
    const id = value.trim();
    if (!id) return 'Введите телефон или email';
    if (id.includes('@')) return isEmail(id) ? '' : 'Некорректный email, например name@example.com';
    return isPhone(id) ? '' : 'Введите телефон полностью: +998 XX XXX XX XX';
  },

  password: value => {
    if (!value) return 'Введите пароль';
    if (value.length < 8) return 'Пароль должен быть не короче 8 символов';
    if (value.length > 64) return 'Пароль не должен быть длиннее 64 символов';
    if (/\s/.test(value)) return 'Пароль не должен содержать пробелы';
    if (!new RegExp(`[${LETTERS}]`).test(value)) return 'Добавьте хотя бы одну букву';
    if (!/\d/.test(value)) return 'Добавьте хотя бы одну цифру';
    return '';
  },

  loginPassword: value => (value ? '' : 'Введите пароль'),

  confirm: value => {
    if (!value) return 'Повторите пароль';
    return value === registerPassword.value ? '' : 'Пароли не совпадают';
  },

  consent: (checked) => (checked ? '' : 'Нужно согласие с условиями')
};

// Конец правил проверки



// Начало маски телефона

// Формат +998 XX XXX XX XX, пользователь может вводить цифры в любом порядке
function formatPhone(raw) {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('998')) digits = digits.slice(3);
  digits = digits.slice(0, 9);

  let out = '+998';
  if (digits.length) out += ' ' + digits.slice(0, 2);
  if (digits.length > 2) out += ' ' + digits.slice(2, 5);
  if (digits.length > 5) out += ' ' + digits.slice(5, 7);
  if (digits.length > 7) out += ' ' + digits.slice(7, 9);
  return out;
}

document.querySelectorAll('[data-mask="phone"]').forEach(input => {
  input.addEventListener('input', () => {
    input.value = formatPhone(input.value);
  });
});

// Конец маски телефона



// Начало индикатора сложности пароля

// 0 — пусто, 1 — слабый, 2 — средний, 3 — надежный
function passwordLevel(value) {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  if (/[a-zа-яё]/.test(value) && /[A-ZА-ЯЁ]/.test(value)) score++;
  if (/\d/.test(value) && /[^A-Za-zА-Яа-яЁё\d\s]/.test(value)) score++;
  if (score <= 1) return 1;
  if (score <= 2) return 2;
  return 3;
}

registerPassword.addEventListener('input', () => {
  registerForm.querySelector('.strength').dataset.level = passwordLevel(registerPassword.value);
});

// Конец индикатора сложности пароля



// Начало вывода ошибок

// У чекбокса ошибка выводится отдельным блоком сразу после него
function errorOf(input) {
  const field = input.closest('.field');
  return field ? field.querySelector('.field-error') : input.closest('.field-check').nextElementSibling;
}

function showError(input, message) {
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  errorOf(input).textContent = message;
}

function validateInput(input, form) {
  const rule = rules[input.dataset.rule];
  const value = input.type === 'checkbox' ? input.checked : input.value;
  const message = rule ? rule(value, form) : '';
  showError(input, message);
  return !message;
}

// Проверяем поле сразу после ухода из него, если в форме уже была попытка отправки
const submitted = new WeakSet();
document.querySelectorAll('.auth-form [data-rule]').forEach(input => {
  const form = input.form;
  const check = () => {
    if (submitted.has(form)) validateInput(input, form);
  };
  input.addEventListener('blur', check);
  input.addEventListener('input', check);
  input.addEventListener('change', check);
});

// Конец вывода ошибок



// Начало переключения режимов

let currentMode = 'login';

function setMode(mode) {
  currentMode = mode;
  authTabs.forEach(tab => tab.classList.toggle('active', tab.dataset.mode === mode));
  authTitle.textContent = TITLES[mode];
  loginForm.hidden = mode !== 'login';
  registerForm.hidden = mode !== 'register';

  // При переключении очищаем старые ошибки и уведомления
  [loginForm, registerForm].forEach(form => {
    form.reset();
    submitted.delete(form);
    form.querySelectorAll('.field-error').forEach(el => (el.textContent = ''));
    form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
    form.querySelector('.auth-notice').textContent = '';
  });
  registerForm.querySelector('.strength').dataset.level = 0;
}

authTabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.mode)));
document.querySelectorAll('[data-switch]').forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.switch));
});

// Конец переключения режимов



// Начало отправки форм

function handleSubmit(form, e) {
  e.preventDefault();
  submitted.add(form);

  const inputs = [...form.querySelectorAll('[data-rule]')];
  const results = inputs.map(input => validateInput(input, form));
  const firstInvalid = inputs[results.indexOf(false)];

  const notice = form.querySelector('.auth-notice');
  notice.classList.remove('success');

  if (firstInvalid) {
    firstInvalid.focus();
    notice.textContent = '';
    return;
  }

  // Данные никуда не отправляются: это демонстрация проверок
  notice.classList.add('success');
  notice.textContent = currentMode === 'login'
    ? 'Данные введены корректно. Демо-режим: вход не выполнен.'
    : 'Данные введены корректно. Демо-режим: аккаунт не создан.';
  form.reset();
  registerForm.querySelector('.strength').dataset.level = 0;
  submitted.delete(form);
  form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
}

loginForm.addEventListener('submit', e => handleSubmit(loginForm, e));
registerForm.addEventListener('submit', e => handleSubmit(registerForm, e));

// Конец отправки форм



// Начало показа пароля

document.querySelectorAll('[data-toggle]').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.toggle);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Скрыть' : 'Показать';
    btn.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
  });
});

// Конец показа пароля



// Начало открытия и закрытия окна

let lastTrigger = null;

function openAuth(trigger) {
  lastTrigger = trigger;
  authModal.classList.add('open');
  authModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  const firstInput = authModal.querySelector('.auth-form:not([hidden]) .field-input');
  if (firstInput) firstInput.focus();
}

function closeAuth() {
  authModal.classList.remove('open');
  authModal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
  if (lastTrigger) lastTrigger.focus();
}

document.querySelectorAll('[data-open-auth]').forEach(btn => {
  btn.addEventListener('click', () => openAuth(btn));
});

authModal.querySelectorAll('[data-close]').forEach(el => {
  el.addEventListener('click', closeAuth);
});

document.addEventListener('keydown', e => {
  if (!authModal.classList.contains('open')) return;

  if (e.key === 'Escape') {
    closeAuth();
    return;
  }

  // Фокус не уходит за пределы окна
  if (e.key === 'Tab') {
    const focusable = [...authModal.querySelectorAll('button, input, a[href]')]
      .filter(el => !el.disabled && el.offsetParent !== null);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

// Конец открытия и закрытия окна
