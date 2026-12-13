'use strict';

/* =============================================
   UTILS
   ============================================= */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

const CLASS_META = {
  "Murah":          { badge: "badge--murah",          bar: "#16a34a", card: "c--murah"          },
  "Menengah Bawah": { badge: "badge--menengah-bawah", bar: "#ca8a04", card: "c--menengah-bawah" },
  "Menengah Atas":  { badge: "badge--menengah-atas",  bar: "#c2410c", card: "c--menengah-atas"  },
  "Mahal":          { badge: "badge--mahal",           bar: "#b91c1c", card: "c--mahal"          },
};

function slugify(str) {
  return str.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function timeAgo(dateOrTs) {
  const ts = typeof dateOrTs === 'number' ? dateOrTs : new Date(dateOrTs).getTime();
  const diff = (Date.now() - ts) / 1000;
  if (isNaN(diff) || diff < 60)   return 'baru saja';
  if (diff < 3600) return Math.floor(diff / 60) + ' mnt lalu';
  if (diff < 86400) return Math.floor(diff / 3600) + ' jam lalu';
  return Math.floor(diff / 86400) + ' hari lalu';
}

/* =============================================
   TOAST
   ============================================= */
const Toast = {
  show(msg, type = 'info', duration = 3500) {
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.innerHTML = `<span>${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span><span>${msg}</span>`;
    $('#toast-container').appendChild(el);
    setTimeout(() => {
      el.classList.add('toast--out');
      setTimeout(() => el.remove(), 350);
    }, duration);
  }
};

/* =============================================
   AUTH STATE & MANAGER
   ============================================= */
const Auth = {
  TOKEN_KEY: 'carprice_auth_token',
  USER_KEY: 'carprice_user_info',

  token: null,
  user: null,

  init() {
    this.token = localStorage.getItem(this.TOKEN_KEY);
    try {
      this.user = JSON.parse(localStorage.getItem(this.USER_KEY));
    } catch {
      this.user = null;
    }
    this.updateUI();
    if (this.token) {
      this.verifySession();
    }
  },

  setSession(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    this.updateUI();
    loadHistory();
  },

  clearSession() {
    this.token = null;
    this.user = null;
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.updateUI();
    loadHistory();
  },

  async verifySession() {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'x-auth-token': this.token }
      });
      if (!res.ok) {
        this.clearSession();
        return;
      }
      const data = await res.json();
      this.user = data.user;
      localStorage.setItem(this.USER_KEY, JSON.stringify(this.user));
      this.updateUI();
      loadHistory();
    } catch {
      // offline or network error, keep current state
    }
  },

  updateUI() {
    const guestEl = $('#auth-guest');
    const userEl = $('#auth-user');
    const userNameEl = $('#user-display-name');
    const historyDesc = $('#history-sub-desc');

    if (this.token && this.user) {
      guestEl.hidden = true;
      userEl.hidden = false;
      userNameEl.textContent = this.user.name || 'Pengunjung';
      historyDesc.textContent = `Tersimpan di akun cloud ${this.user.email}`;
    } else {
      guestEl.hidden = false;
      userEl.hidden = true;
      historyDesc.textContent = 'Tersimpan di browser Anda (Masuk untuk simpan ke akun)';
    }
  }
};

/* =============================================
   AUTH MODAL & TABS
   ============================================= */
const Modal = {
  backdrop: $('#auth-modal'),
  tabLogin: $('#tab-login'),
  tabRegister: $('#tab-register'),
  formLogin: $('#login-form'),
  formRegister: $('#register-form'),

  open(tab = 'login') {
    this.backdrop.hidden = false;
    this.switchTab(tab);
  },

  close() {
    this.backdrop.hidden = true;
    this.clearErrors();
  },

  switchTab(tab) {
    if (tab === 'login') {
      this.tabLogin.classList.add('active');
      this.tabRegister.classList.remove('active');
      this.formLogin.hidden = false;
      this.formRegister.hidden = true;
      setTimeout(() => $('#login-email')?.focus(), 50);
    } else {
      this.tabRegister.classList.add('active');
      this.tabLogin.classList.remove('active');
      this.formLogin.hidden = true;
      this.formRegister.hidden = false;
      setTimeout(() => $('#reg-name')?.focus(), 50);
    }
    this.clearErrors();
  },

  clearErrors() {
    $$('.auth-form .field').forEach(f => f.classList.remove('has-error'));
    $$('.auth-form .inp').forEach(i => i.classList.remove('is-invalid'));
  }
};

// Modal bindings
$('#open-login-btn').addEventListener('click', () => Modal.open('login'));
$('#open-register-btn').addEventListener('click', () => Modal.open('register'));
$('#modal-close').addEventListener('click', () => Modal.close());
$('#tab-login').addEventListener('click', () => Modal.switchTab('login'));
$('#tab-register').addEventListener('click', () => Modal.switchTab('register'));
$('#switch-to-register').addEventListener('click', e => { e.preventDefault(); Modal.switchTab('register'); });
$('#switch-to-login').addEventListener('click', e => { e.preventDefault(); Modal.switchTab('login'); });

Modal.backdrop.addEventListener('click', e => {
  if (e.target === Modal.backdrop) Modal.close();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !Modal.backdrop.hidden) {
    Modal.close();
  }
});

/* =============================================
   LOGIN & REGISTER SUBMIT
   ============================================= */
$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#login-email').value.trim();
  const password = $('#login-password').value;

  let valid = true;
  if (!email || !email.includes('@')) {
    $('#field-login-email').classList.add('has-error');
    valid = false;
  } else {
    $('#field-login-email').classList.remove('has-error');
  }

  if (!password) {
    $('#field-login-password').classList.add('has-error');
    valid = false;
  } else {
    $('#field-login-password').classList.remove('has-error');
  }

  if (!valid) return;

  const btn = $('#btn-submit-login');
  btn.disabled = true;
  $('.btn-idle', btn).hidden = true;
  $('.btn-loading', btn).hidden = false;

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Gagal masuk.');

    Auth.setSession(data.token, data.user);
    Modal.close();
    Toast.show(`Selamat datang, ${data.user.name}!`, 'success');
  } catch (err) {
    Toast.show(err.message, 'error');
  } finally {
    btn.disabled = false;
    $('.btn-idle', btn).hidden = false;
    $('.btn-loading', btn).hidden = true;
  }
});

$('#register-form').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('#reg-name').value.trim();
  const email = $('#reg-email').value.trim();
  const password = $('#reg-password').value;

  let valid = true;
  if (name.length < 2) {
    $('#field-reg-name').classList.add('has-error');
    valid = false;
  } else {
    $('#field-reg-name').classList.remove('has-error');
  }

  if (!email || !email.includes('@')) {
    $('#field-reg-email').classList.add('has-error');
    valid = false;
  } else {
    $('#field-reg-email').classList.remove('has-error');
  }

  if (password.length < 6) {
    $('#field-reg-password').classList.add('has-error');
    valid = false;
  } else {
    $('#field-reg-password').classList.remove('has-error');
  }

  if (!valid) return;

  const btn = $('#btn-submit-register');
  btn.disabled = true;
  $('.btn-idle', btn).hidden = true;
  $('.btn-loading', btn).hidden = false;

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Registrasi gagal.');

    Auth.setSession(data.token, data.user);
    Modal.close();
    Toast.show(`Akun berhasil dibuat! Halo, ${data.user.name}`, 'success');
  } catch (err) {
    Toast.show(err.message, 'error');
  } finally {
    btn.disabled = false;
    $('.btn-idle', btn).hidden = false;
    $('.btn-loading', btn).hidden = true;
  }
});

$('#logout-btn').addEventListener('click', async () => {
  try {
    if (Auth.token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'x-auth-token': Auth.token }
      });
    }
  } catch {}
  Auth.clearSession();
  Toast.show('Anda telah keluar.', 'info');
});

/* =============================================
   SEARCHABLE SELECT COMPONENT
   ============================================= */
class SearchableSelect {
  constructor(hostId, options, placeholder, onChange) {
    this.host = $(`#${hostId}`);
    this.options = options;
    this.placeholder = placeholder;
    this.onChange = onChange;
    this.value = '';
    this._build();
    this._bind();
  }

  _build() {
    this.root = document.createElement('div');
    this.root.className = 'ss';
    this.root.innerHTML = `
      <div class="ss-display">${this.placeholder}<span class="ss-caret">▾</span></div>
      <div class="ss-search"><input class="ss-search-inp" type="text" placeholder="🔍 Ketik untuk cari…"></div>
      <div class="ss-list"></div>`;
    this.host.appendChild(this.root);
    this.display   = this.root.querySelector('.ss-display');
    this.searchInp = this.root.querySelector('.ss-search-inp');
    this.list      = this.root.querySelector('.ss-list');
    this._renderOptions(this.options);
  }

  _renderOptions(opts) {
    this.list.innerHTML = opts.length
      ? opts.map(o => `<div class="ss-opt${o === this.value ? ' active' : ''}" data-value="${o}">${o}</div>`).join('')
      : '<div class="ss-no-results">Tidak ditemukan</div>';
  }

  _bind() {
    this.display.addEventListener('click', () => this._toggle());

    this.searchInp.addEventListener('input', () => {
      const q = this.searchInp.value.toLowerCase();
      this._renderOptions(this.options.filter(o => o.toLowerCase().includes(q)));
    });

    this.searchInp.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        this._close();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const firstOpt = this.list.querySelector('.ss-opt');
        if (firstOpt) this.select(firstOpt.dataset.value);
      }
    });

    this.list.addEventListener('click', e => {
      const opt = e.target.closest('.ss-opt');
      if (!opt) return;
      this.select(opt.dataset.value);
    });

    document.addEventListener('click', e => {
      if (!this.root.contains(e.target)) this._close();
    });
  }

  _toggle() {
    this.root.classList.contains('ss--open') ? this._close() : this._open();
  }
  _open() {
    this.root.classList.add('ss--open');
    setTimeout(() => this.searchInp.focus(), 50);
    this.searchInp.value = '';
    this._renderOptions(this.options);
  }
  _close() {
    this.root.classList.remove('ss--open');
  }

  select(val) {
    this.value = val;
    this.display.textContent = val;
    this.display.classList.add('has-value');
    this.display.insertAdjacentHTML('beforeend', '<span class="ss-caret">▾</span>');
    this._renderOptions(this.options);
    this._close();
    this.onChange(val);
  }

  reset() {
    this.value = '';
    this.display.className = 'ss-display';
    this.display.textContent = this.placeholder;
    this.display.insertAdjacentHTML('beforeend', '<span class="ss-caret">▾</span>');
    this._renderOptions(this.options);
    this._close();
  }

  setOptions(opts) {
    this.options = opts || [];
    this.value = '';
    this.display.className = 'ss-display';
    this.display.textContent = this.placeholder;
    this.display.insertAdjacentHTML('beforeend', '<span class="ss-caret">▾</span>');
    this._renderOptions(this.options);
  }
}

/* =============================================
   HISTORY (LOCAL & SERVER SYNC)
   ============================================= */
const LocalHistory = {
  KEY: 'carprice_history',
  get() { try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch { return []; } },
  add(entry) {
    const h = this.get();
    h.unshift({ ...entry, ts: Date.now() });
    localStorage.setItem(this.KEY, JSON.stringify(h.slice(0, 15)));
  },
  clear() { localStorage.removeItem(this.KEY); },
};

async function loadHistory() {
  if (Auth.token) {
    try {
      const res = await fetch('/api/user/history', {
        headers: { 'x-auth-token': Auth.token }
      });
      if (res.ok) {
        const data = await res.json();
        renderHistoryList(data.history || []);
        return;
      }
    } catch {}
  }
  renderHistoryList(LocalHistory.get());
}

let currentHistoryData = [];

function renderHistoryList(items, updateStore = true) {
  if (updateStore) {
    currentHistoryData = items || [];
  }
  const grid = $('#history-grid');
  const empty = $('#history-empty');
  const clearBtn = $('#clear-history');

  grid.querySelectorAll('.history-card').forEach(c => c.remove());

  if (!items || !items.length) {
    empty.style.display = '';
    clearBtn.hidden = true;
    return;
  }
  empty.style.display = 'none';
  clearBtn.hidden = !Auth.token ? false : true; // Guest can clear local history

  items.forEach(it => {
    const m = CLASS_META[it.kategori] || {};
    const card = document.createElement('div');
    card.className = 'history-card';
    const timeText = timeAgo(it.created_at || it.ts);
    const carName = it.model && it.model !== 'Lainnya' ? `${it.brand} ${it.model}` : it.brand;

    card.innerHTML = `
      <div class="hcard-top">
        <span class="hcard-badge result-badge ${m.badge}">${it.kategori}</span>
        <span class="hcard-time">${timeText}</span>
      </div>
      <div class="hcard-range">${it.rentang_harga}</div>
      <div class="hcard-specs">
        <span class="hcard-spec">🚗 ${carName}</span>
        <span class="hcard-spec">📅 ${it.year}</span>
        <span class="hcard-spec">📍 ${it.location}</span>
        <span class="hcard-spec">⚙️ ${it.machine_type}</span>
        <span class="hcard-spec">🛣 ${Number(it.kilometer).toLocaleString('id')} km</span>
      </div>
      <div class="hcard-conf">Keyakinan: <strong>${Number(it.confidence).toFixed(1)}%</strong></div>`;
    grid.appendChild(card);
  });
}

/* =============================================
   DONUT CHART
   ============================================= */
function animateDonut(pct, color) {
  const arc  = $('#donut-arc');
  const pctEl = $('#donut-pct');
  const circ  = 314.16;
  arc.style.stroke = color;

  requestAnimationFrame(() => {
    arc.style.strokeDashoffset = circ - (pct / 100) * circ;
  });

  const start = performance.now();
  const duration = 700;
  function tick(now) {
    const p = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    pctEl.textContent = Math.round(pct * ease) + '%';
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* =============================================
   LOAD METADATA
   ============================================= */
let ssBrand, ssModel, ssLocation;
let modelsByBrand = {};

async function loadMetadata() {
  try {
    const res  = await fetch('/api/metadata');
    if (!res.ok) throw new Error('Gagal memuat metadata');
    const data = await res.json();

    modelsByBrand = data.options.models_by_brand || {};

    // Inisialisasi dropdown Model
    const firstBrand = data.options.brand[0] || 'Toyota';
    const initModels = modelsByBrand[firstBrand] || ['Lainnya'];
    
    ssModel = new SearchableSelect('ss-model', initModels, 'Pilih model…', v => {
      $('#model').value = v;
      clearFieldError('model');
    });

    // Inisialisasi dropdown Merek dengan cascading ke Model
    ssBrand = new SearchableSelect('ss-brand', data.options.brand, 'Pilih merek…', v => {
      $('#brand').value = v;
      clearFieldError('brand');
      
      const availableModels = modelsByBrand[v] || ['Lainnya'];
      ssModel.setOptions(availableModels);
      if (availableModels.length > 0) {
        ssModel.select(availableModels[0]);
      }
    });

    ssLocation = new SearchableSelect('ss-location', data.options.location, 'Pilih kota…',  v => {
      $('#location').value = v;
      clearFieldError('location');
    });

    // Set model default awal
    if (initModels.length > 0) {
      ssModel.select(initModels[0]);
    }

    const group = $('#machine_type-group');
    data.options.machine_type.forEach((mt, i) => {
      const pill = document.createElement('span');
      pill.className = 'radio-pill';
      pill.textContent = mt;
      pill.addEventListener('click', () => {
        $$('.radio-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        $('#machine_type').value = mt;
        clearFieldError('machine_type');
      });
      if (i === 0) { pill.classList.add('active'); $('#machine_type').value = mt; }
      group.appendChild(pill);
    });

    $('#stat-accuracy').textContent = data.metrics.accuracy + '%';
    renderModelInfo(data.metrics, data.price_ranges);

    // Populate komparasi dropdowns
    const fillSelect = (id, items, placeholder) => {
      const el = $(`#${id}`);
      if (!el) return;
      el.innerHTML = `<option value="">${placeholder}</option>` +
        items.map(it => `<option value="${it}">${it}</option>`).join('');
    };

    fillSelect('cmp-brand-a', data.options.brand, 'Pilih merek…');
    fillSelect('cmp-brand-b', data.options.brand, 'Pilih merek…');
    fillSelect('cmp-loc-a',   data.options.location, 'Pilih kota…');
    fillSelect('cmp-loc-b',   data.options.location, 'Pilih kota…');

    // Cascading model untuk Mobil A dan Mobil B
    const updateCompareModels = (brandSelId, modelSelId) => {
      const brand = $(`#${brandSelId}`)?.value;
      const list = modelsByBrand[brand] || ['Lainnya'];
      fillSelect(modelSelId, list, 'Pilih model…');
      if (list.length > 0 && $(`#${modelSelId}`)) {
        $(`#${modelSelId}`).value = list[0];
      }
    };

    $('#cmp-brand-a')?.addEventListener('change', () => updateCompareModels('cmp-brand-a', 'cmp-model-a'));
    $('#cmp-brand-b')?.addEventListener('change', () => updateCompareModels('cmp-brand-b', 'cmp-model-b'));

    // Default selection jika tersedia
    if (data.options.brand.length > 0 && $('#cmp-brand-a')) {
      $('#cmp-brand-a').value = data.options.brand[0];
      updateCompareModels('cmp-brand-a', 'cmp-model-a');
    }
    if (data.options.brand.length > 1 && $('#cmp-brand-b')) {
      $('#cmp-brand-b').value = data.options.brand[1];
      updateCompareModels('cmp-brand-b', 'cmp-model-b');
    }
    if (data.options.location.length > 0) {
      if ($('#cmp-loc-a')) $('#cmp-loc-a').value = data.options.location[0];
      if ($('#cmp-loc-b')) $('#cmp-loc-b').value = data.options.location[0];
    }

  } catch (err) {
    Toast.show('Gagal memuat data dari server.', 'error');
    console.error(err);
  }
}

/* =============================================
   MODEL INFO
   ============================================= */
function renderModelInfo(metrics, priceRanges) {
  const topGrid = $('#model-top-grid');
  topGrid.innerHTML = '';

  topGrid.appendChild(modelBox('Akurasi', metrics.accuracy + '%', 'pada data uji'));

  Object.entries(priceRanges).forEach(([label, range]) => {
    topGrid.appendChild(modelBox(label, range, ''));
  });

  const classGrid = $('#model-class-grid');
  classGrid.innerHTML = '';
  Object.entries(metrics.per_class || {}).forEach(([cls, m]) => {
    const slug = slugify(cls);
    const card = document.createElement('div');
    card.className = `model-class-card c--${slug}`;
    card.innerHTML = `
      <div class="model-class-name">${cls}</div>
      <div class="model-class-metrics">
        <div class="metric-item"><div class="metric-val">${m.precision}%</div><div class="metric-lbl">Precision</div></div>
        <div class="metric-item"><div class="metric-val">${m.recall}%</div><div class="metric-lbl">Recall</div></div>
        <div class="metric-item"><div class="metric-val">${m.f1}%</div><div class="metric-lbl">F1-Score</div></div>
      </div>`;
    classGrid.appendChild(card);
  });
}

function modelBox(label, value, sub) {
  const div = document.createElement('div');
  div.className = 'model-box';
  div.innerHTML = `
    <div class="model-box-label">${label}</div>
    <div class="model-box-value">${value}</div>
    ${sub ? `<div class="model-box-sub">${sub}</div>` : ''}`;
  return div;
}

/* =============================================
   FORM VALIDATION
   ============================================= */
function validate() {
  const fields = [
    { id: 'brand',        check: v => v.trim() !== '' },
    { id: 'model',        check: v => v.trim() !== '' },
    { id: 'year',         check: v => v && +v >= 1990 && +v <= 2026 },
    { id: 'kilometer',    check: v => v !== '' && +v >= 0 && +v <= 500000 },
    { id: 'location',     check: v => v.trim() !== '' },
    { id: 'machine_type', check: v => v.trim() !== '' },
  ];
  let valid = true;
  fields.forEach(({ id, check }) => {
    const el  = $(`#${id}`);
    const val = el?.value ?? '';
    if (!check(val)) {
      setFieldError(id);
      valid = false;
    } else {
      clearFieldError(id);
    }
  });
  return valid;
}

function setFieldError(id) {
  const f = $(`#field-${id}`);
  if (f) { f.classList.add('has-error'); $(`#${id}`).classList?.add('is-invalid'); }
}
function clearFieldError(id) {
  const f = $(`#field-${id}`);
  if (f) { f.classList.remove('has-error'); $(`#${id}`).classList?.remove('is-invalid'); }
}

/* =============================================
   SUBMIT PREDICTION
   ============================================= */
$('#predict-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!validate()) { Toast.show('Mohon lengkapi semua field.', 'error'); return; }

  const btn = $('#submit-btn');
  btn.disabled = true;
  $('#btn-idle').hidden   = true;
  $('#btn-loading').hidden = false;

  const payload = {
    brand:        $('#brand').value,
    model:        $('#model').value || 'Lainnya',
    year:         parseInt($('#year').value),
    kilometer:    parseFloat($('#kilometer').value),
    location:     $('#location').value,
    machine_type: $('#machine_type').value,
  };

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (Auth.token) {
      headers['x-auth-token'] = Auth.token;
    }

    const res = await fetch('/api/predict', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Server error'); }

    const data = await res.json();
    showResult(data, payload);
    
    // Save locally for guest, or refresh cloud history for user
    if (!Auth.token) {
      LocalHistory.add({ ...data, ...payload });
      renderHistoryList(LocalHistory.get());
    } else {
      loadHistory();
    }
    Toast.show('Prediksi harga berhasil dikalkulasi!', 'success');

  } catch (err) {
    Toast.show('Error: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    $('#btn-idle').hidden   = false;
    $('#btn-loading').hidden = true;
  }
});

/* =============================================
   SHOW RESULT
   ============================================= */
function showResult(data, input) {
  const { kategori, rentang_harga, confidence, probabilitas } = data;
  const m = CLASS_META[kategori] || { badge: '', bar: '#2563eb' };

  const badge = $('#result-badge');
  badge.textContent = kategori;
  badge.className   = `result-badge ${m.badge}`;
  $('#result-range').textContent = rentang_harga;
  const carName = input.model && input.model !== 'Lainnya' ? `${input.brand} ${input.model}` : input.brand;
  $('#result-subtitle').textContent = `${carName} (${input.year}) · ${Number(input.kilometer).toLocaleString('id')} km`;

  setTimeout(() => animateDonut(confidence, m.bar), 50);

  const probList = $('#prob-list');
  probList.innerHTML = '';
  Object.entries(probabilitas).sort((a, b) => b[1] - a[1]).forEach(([cls, pct]) => {
    const cm = CLASS_META[cls] || { bar: '#94a3b8' };
    const item = document.createElement('div');
    item.className = 'prob-item';
    item.innerHTML = `
      <div class="prob-meta">
        <span class="prob-name">${cls}</span>
        <span class="prob-pct">${pct.toFixed(1)}%</span>
      </div>
      <div class="prob-track">
        <div class="prob-fill" style="width:0%;background:${cm.bar}" data-w="${pct}"></div>
      </div>`;
    probList.appendChild(item);
  });
  setTimeout(() => { $$('.prob-fill[data-w]').forEach(el => { el.style.width = el.dataset.w + '%'; }); }, 80);

  const chips = $('#result-chips');
  chips.innerHTML = [
    ['🚗', carName],
    ['📅', input.year],
    ['🛣', Number(input.kilometer).toLocaleString('id') + ' km'],
    ['📍', input.location],
    ['⚙️', input.machine_type],
  ].map(([icon, val]) => `<div class="chip"><span class="chip-icon">${icon}</span>${val}</div>`).join('');

  // Update Simulasi Kredit, Proyeksi Depresiasi, & Estimasi Pajak TCO
  currentEstimatedPrice = getEstimatedPrice(kategori, rentang_harga);
  renderLoanCalculation();
  renderDepreciation(currentEstimatedPrice, input.year);
  renderTcoEstimate(kategori, currentEstimatedPrice);

  $('#form-card').hidden   = true;
  $('#result-card').hidden = false;
  $('#result-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* =============================================
   RESET FORM
   ============================================= */
$('#reset-btn').addEventListener('click', () => {
  $('#donut-arc').style.strokeDashoffset = '314.16';
  $('#donut-pct').textContent = '0%';

  ssBrand?.reset();
  ssModel?.reset();
  ssLocation?.reset();

  $$('.radio-pill').forEach((p, i) => { p.classList.toggle('active', i === 0); });
  const firstPill = $('.radio-pill');
  if (firstPill) $('#machine_type').value = firstPill.textContent;

  $('#year').value = '';
  $('#kilometer').value = '';

  ['brand','model','year','kilometer','location','machine_type'].forEach(clearFieldError);

  $('#result-card').hidden = true;
  $('#form-card').hidden   = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* =============================================
   CLEAR LOCAL HISTORY
   ============================================= */
$('#clear-history').addEventListener('click', () => {
  if (!confirm('Hapus riwayat prediksi dari browser?')) return;
  LocalHistory.clear();
  renderHistoryList([]);
  Toast.show('Riwayat lokal dibersihkan.', 'info');
});

/* =============================================
   SIMULASI KREDIT & DEPRESIASI
   ============================================= */
let currentEstimatedPrice = 200000000;
let currentDpPct = 20;
let currentTenorYears = 3;

function getEstimatedPrice(kategori, rangeStr) {
  const nums = (rangeStr || '').match(/\d+(\.\d+)?/g);
  if (nums && nums.length >= 2) {
    return ((parseFloat(nums[0]) + parseFloat(nums[1])) / 2) * 1000000;
  } else if (nums && nums.length === 1) {
    const val = parseFloat(nums[0]) * 1000000;
    return (rangeStr.includes('≤') || rangeStr.includes('<')) ? val * 0.88 : val * 1.15;
  }
  const fallback = { "Murah": 130000000, "Menengah Bawah": 195000000, "Menengah Atas": 305000000, "Mahal": 450000000 };
  return fallback[kategori] || 200000000;
}

function renderLoanCalculation() {
  const dpAmount = currentEstimatedPrice * (currentDpPct / 100);
  const loanPrincipal = currentEstimatedPrice - dpAmount;
  const annualRate = 0.07;
  const totalInterest = loanPrincipal * annualRate * currentTenorYears;
  const totalDebt = loanPrincipal + totalInterest;
  const totalMonths = currentTenorYears * 12;
  const monthlyPayment = totalDebt / totalMonths;
  const adminFee = dpAmount * 0.05;
  const firstPayment = dpAmount + adminFee + monthlyPayment;

  if ($('#dp-pct-label')) $('#dp-pct-label').textContent = `${currentDpPct}%`;
  if ($('#dp-rp-label')) $('#dp-rp-label').textContent = `Rp ${(dpAmount / 1000000).toFixed(1)} Jt`;
  if ($('#tenor-label')) $('#tenor-label').textContent = `${currentTenorYears} Tahun (${totalMonths} Bulan)`;
  if ($('#calc-monthly-val')) $('#calc-monthly-val').textContent = `Rp ${Math.round(monthlyPayment).toLocaleString('id')} / bln`;
  if ($('#calc-first-pay-val')) $('#calc-first-pay-val').textContent = `Rp ${Math.round(firstPayment).toLocaleString('id')}`;
}

function renderDepreciation(basePrice, carYear) {
  const grid = $('#deprec-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const rates = [
    { label: '+1 Tahun', desc: 'Estimasi nilai tahun ke-1', factor: 0.86, retain: 'Retensi ~86%' },
    { label: '+2 Tahun', desc: 'Estimasi nilai tahun ke-2', factor: 0.74, retain: 'Retensi ~74%' },
    { label: '+3 Tahun', desc: 'Estimasi nilai tahun ke-3', factor: 0.63, retain: 'Retensi ~63%' },
  ];

  rates.forEach(r => {
    const projected = basePrice * r.factor;
    const card = document.createElement('div');
    card.className = 'deprec-card';
    card.innerHTML = `
      <div class="deprec-year">${r.label}</div>
      <div class="deprec-ret">${r.retain}</div>
      <div class="deprec-val">Rp ${(projected / 1000000).toFixed(1)} Jt</div>
      <div class="deprec-sub">${r.desc}</div>
    `;
    grid.appendChild(card);
  });
}

function renderTcoEstimate(kategori, basePrice) {
  // PKB ~ 1.7% of NJKB (which is ~70% of market value) + SWDKLLJ Rp 143.000
  const pkbEstimate = Math.max(1200000, Math.round((basePrice * 0.70 * 0.018) + 143000));
  
  // Biaya servis tahunan: ganti oli 2x + filter & tune up
  const serviceRates = { "Murah": 1500000, "Menengah Bawah": 2200000, "Menengah Atas": 3200000, "Mahal": 5000000 };
  const serviceEstimate = serviceRates[kategori] || 2500000;
  
  // BBM: Asumsi 12.000 km/thn, konsumsi 1:12 km/L (1.000 L x Rp 12.000 avg)
  const fuelEstimate = 1000 * 12000;
  const totalTco = pkbEstimate + serviceEstimate + fuelEstimate;

  if ($('#tco-tax-val')) $('#tco-tax-val').textContent = `Rp ${Math.round(pkbEstimate).toLocaleString('id')}`;
  if ($('#tco-service-val')) $('#tco-service-val').textContent = `Rp ${Math.round(serviceEstimate).toLocaleString('id')}`;
  if ($('#tco-fuel-val')) $('#tco-fuel-val').textContent = `Rp ${Math.round(fuelEstimate).toLocaleString('id')}`;
  if ($('#tco-total-val')) $('#tco-total-val').textContent = `Rp ${Math.round(totalTco).toLocaleString('id')} / thn`;
}

$$('#dp-pills .pill-opt').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('#dp-pills .pill-opt').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentDpPct = parseInt(btn.dataset.dp, 10) || 20;
    renderLoanCalculation();
  });
});

$$('#tenor-pills .pill-opt').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('#tenor-pills .pill-opt').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentTenorYears = parseInt(btn.dataset.years, 10) || 3;
    renderLoanCalculation();
  });
});

/* =============================================
   CETAK LAPORAN & THEME TOGGLE
   ============================================= */
$('#btn-print-report')?.addEventListener('click', () => {
  const d = new Date();
  const dateStr = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const certDate = $('#cert-date');
  const certCode = $('#cert-code');
  if (certDate) certDate.textContent = dateStr;
  if (certCode) certCode.textContent = 'CPI-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  window.print();
});

const savedTheme = localStorage.getItem('carprice_theme');
if (savedTheme === 'dark') {
  document.documentElement.setAttribute('data-theme', 'dark');
}
$('#theme-toggle')?.addEventListener('click', () => {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const newTheme = isDark ? 'light' : 'dark';
  if (newTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  localStorage.setItem('carprice_theme', newTheme);
});

/* =============================================
   KOMPARASI 2 MOBIL
   ============================================= */
function renderComparison(carA, resA, carB, resB) {
  const card = $('#compare-result-card');
  const colA = $('#cmp-res-col-a');
  const colB = $('#cmp-res-col-b');
  const concBox = $('#cmp-conclusion-box');

  const metaA = CLASS_META[resA.kategori] || {};
  const metaB = CLASS_META[resB.kategori] || {};

  const nameA = carA.model && carA.model !== 'Lainnya' ? `${carA.brand} ${carA.model}` : carA.brand;
  const nameB = carB.model && carB.model !== 'Lainnya' ? `${carB.brand} ${carB.model}` : carB.brand;

  colA.innerHTML = `
    <div class="cmp-name">Mobil A: ${nameA} (${carA.year})</div>
    <span class="result-badge ${metaA.badge || ''}">${resA.kategori}</span>
    <div class="cmp-range">${resA.rentang_harga}</div>
    <div class="cmp-specs">
      <span>📍 Lokasi: <strong>${carA.location}</strong></span>
      <span>🛣 Jarak: <strong>${Number(carA.kilometer).toLocaleString('id')} km</strong></span>
      <span>⚙️ Transmisi: <strong>${carA.machine_type}</strong></span>
      <span>🎯 Keyakinan: <strong>${Number(resA.confidence).toFixed(1)}%</strong></span>
    </div>
  `;

  colB.innerHTML = `
    <div class="cmp-name">Mobil B: ${nameB} (${carB.year})</div>
    <span class="result-badge ${metaB.badge || ''}">${resB.kategori}</span>
    <div class="cmp-range">${resB.rentang_harga}</div>
    <div class="cmp-specs">
      <span>📍 Lokasi: <strong>${carB.location}</strong></span>
      <span>🛣 Jarak: <strong>${Number(carB.kilometer).toLocaleString('id')} km</strong></span>
      <span>⚙️ Transmisi: <strong>${carB.machine_type}</strong></span>
      <span>🎯 Keyakinan: <strong>${Number(resB.confidence).toFixed(1)}%</strong></span>
    </div>
  `;

  const priceRank = { "Murah": 1, "Menengah Bawah": 2, "Menengah Atas": 3, "Mahal": 4 };
  const rankA = priceRank[resA.kategori] || 2;
  const rankB = priceRank[resB.kategori] || 2;
  let rec = '';

  if (rankA < rankB) {
    rec = `💡 <strong>${nameA}</strong> berada pada kategori harga lebih ekonomis (<em>${resA.kategori}</em>) dibanding <strong>${nameB}</strong>. Pilihan tepat untuk efisiensi budget mobilitas.`;
  } else if (rankA > rankB) {
    rec = `💡 <strong>${nameB}</strong> berada pada kategori harga lebih ekonomis (<em>${resB.kategori}</em>) dibanding <strong>${nameA}</strong>. Pilihan tepat untuk efisiensi budget mobilitas.`;
  } else {
    if (carA.year > carB.year && carA.kilometer < carB.kilometer) {
      rec = `💡 Kedua mobil berada di kelas harga yang sama (<em>${resA.kategori}</em>), namun <strong>${nameA}</strong> lebih muda (${carA.year}) dan jarak tempuh lebih sedikit (${Number(carA.kilometer).toLocaleString('id')} km), sehingga memberikan value yang lebih baik.`;
    } else if (carB.year > carA.year && carB.kilometer < carA.kilometer) {
      rec = `💡 Kedua mobil berada di kelas harga yang sama (<em>${resA.kategori}</em>), namun <strong>${nameB}</strong> lebih muda (${carB.year}) dan jarak tempuh lebih sedikit (${Number(carB.kilometer).toLocaleString('id')} km), sehingga memberikan value yang lebih baik.`;
    } else {
      rec = `💡 Kedua mobil memiliki kelas harga setara (<em>${resA.kategori}</em>). Sebaiknya gunakan fitur Checklist Inspeksi di bawah untuk mengecek kondisi fisik kedua unit secara langsung sebelum memutuskan!`;
    }
  }

  concBox.innerHTML = `
    <h4 style="margin: 0 0 6px 0; font-size: .95rem; font-weight: 800; color: var(--blue-700);">Kesimpulan Rekomendasi</h4>
    <p style="margin: 0; font-size: .84rem; line-height: 1.5; color: var(--slate-700);">${rec}</p>
  `;

  card.hidden = false;
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

$('#btn-do-compare')?.addEventListener('click', async () => {
  const brandA = $('#cmp-brand-a')?.value;
  const modelA = $('#cmp-model-a')?.value || 'Lainnya';
  const yearA  = parseInt($('#cmp-year-a')?.value, 10);
  const kmA    = parseFloat($('#cmp-km-a')?.value);
  const locA   = $('#cmp-loc-a')?.value;
  const transA = $('#cmp-trans-a')?.value;

  const brandB = $('#cmp-brand-b')?.value;
  const modelB = $('#cmp-model-b')?.value || 'Lainnya';
  const yearB  = parseInt($('#cmp-year-b')?.value, 10);
  const kmB    = parseFloat($('#cmp-km-b')?.value);
  const locB   = $('#cmp-loc-b')?.value;
  const transB = $('#cmp-trans-b')?.value;

  if (!brandA || !brandB) {
    Toast.show('Silakan pilih merek untuk Mobil A dan Mobil B.', 'error');
    return;
  }
  if (!yearA || !yearB || !locA || !locB || isNaN(kmA) || isNaN(kmB)) {
    Toast.show('Mohon lengkapi seluruh spesifikasi kedua mobil.', 'error');
    return;
  }

  const btn = $('#btn-do-compare');
  const idle = $('.btn-idle', btn);
  const loading = $('.btn-loading', btn);
  btn.disabled = true;
  if (idle) idle.hidden = true;
  if (loading) loading.hidden = false;

  try {
    const payloadA = { brand: brandA, model: modelA, year: yearA, kilometer: kmA, location: locA, machine_type: transA };
    const payloadB = { brand: brandB, model: modelB, year: yearB, kilometer: kmB, location: locB, machine_type: transB };

    const [resA, resB] = await Promise.all([
      fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadA),
      }),
      fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadB),
      }),
    ]);

    if (!resA.ok || !resB.ok) {
      throw new Error('Gagal memproses prediksi komparasi.');
    }

    const dataA = await resA.json();
    const dataB = await resB.json();

    renderComparison(payloadA, dataA, payloadB, dataB);
    Toast.show('Komparasi berhasil dihitung!', 'success');
  } catch (err) {
    Toast.show('Error: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    if (idle) idle.hidden = false;
    if (loading) loading.hidden = true;
  }
});

/* =============================================
   CHECKLIST INSPEKSI LAPANGAN
   ============================================= */
function initInspectionChecklist() {
  const checkboxes = $$('.chk-inspect');
  const updateScore = () => {
    const checkedCount = checkboxes.filter(c => c.checked).length;
    const total = checkboxes.length;
    const scoreVal = $('#inspect-score-val');
    const scoreDesc = $('#inspect-score-desc');
    const badge = $('#inspect-badge');

    if (scoreVal) scoreVal.textContent = `${checkedCount} / ${total} Poin`;
    if (!badge || !scoreDesc) return;

    if (checkedCount === 0) {
      badge.style.display = 'none';
      scoreDesc.textContent = 'Centang item di atas saat memeriksa kondisi mobil langsung';
    } else if (checkedCount >= 14) {
      badge.style.display = 'inline-block';
      badge.className = 'result-badge badge--murah';
      badge.textContent = 'Kondisi Prima ⭐⭐⭐';
      scoreDesc.textContent = 'Unit terawat sangat baik! Kondisi fisik, mesin, dan surat sangat layak dipinang.';
    } else if (checkedCount >= 10) {
      badge.style.display = 'inline-block';
      badge.className = 'result-badge badge--menengah-bawah';
      badge.textContent = 'Kondisi Cukup ⭐⭐';
      scoreDesc.textContent = 'Mobil masih wajar pakai, namun butuh servis minor atau perbaikan kosmetik. Nego harga!';
    } else {
      badge.style.display = 'inline-block';
      badge.className = 'result-badge badge--mahal';
      badge.textContent = 'Waspada ⚠️';
      scoreDesc.textContent = 'Banyak indikasi minus berat (potensi bekas laka/banjir/turun mesin). Pertimbangkan unit lain!';
    }
  };

  checkboxes.forEach(cb => cb.addEventListener('change', updateScore));
}

/* =============================================
   FILTER & EXPORT CSV RIWAYAT
   ============================================= */
$('#search-history-input')?.addEventListener('input', e => {
  const q = e.target.value.toLowerCase().trim();
  if (!q) {
    renderHistoryList(currentHistoryData, false);
    return;
  }
  const filtered = currentHistoryData.filter(it => 
    (it.brand || '').toLowerCase().includes(q) ||
    (it.model || '').toLowerCase().includes(q) ||
    (it.kategori || '').toLowerCase().includes(q) ||
    (it.location || '').toLowerCase().includes(q) ||
    String(it.year || '').includes(q)
  );
  renderHistoryList(filtered, false);
});

$('#btn-export-csv')?.addEventListener('click', () => {
  if (!currentHistoryData.length) {
    Toast.show('Tidak ada data riwayat untuk diunduh.', 'info');
    return;
  }
  const headers = ['Merek', 'Model', 'Tahun', 'Kilometer', 'Lokasi', 'Transmisi', 'Kategori', 'Rentang_Harga', 'Keyakinan', 'Tanggal'];
  const rows = currentHistoryData.map(it => [
    `"${it.brand || ''}"`,
    `"${it.model || 'Lainnya'}"`,
    it.year || '',
    it.kilometer || 0,
    `"${it.location || ''}"`,
    `"${it.machine_type || ''}"`,
    `"${it.kategori || ''}"`,
    `"${it.rentang_harga || ''}"`,
    `${Number(it.confidence || 0).toFixed(1)}%`,
    `"${new Date(it.created_at || it.ts || Date.now()).toLocaleString('id-ID')}"`
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `carprice_riwayat_${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  Toast.show('File CSV riwayat berhasil diunduh!', 'success');
});

/* =============================================
   INIT
   ============================================= */
Auth.init();
loadMetadata();
loadHistory();
initInspectionChecklist();
