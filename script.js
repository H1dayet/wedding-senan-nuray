const C = CONFIG;
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const start = new Date(C.date);
const [y, mo, dd] = new Intl.DateTimeFormat('en-CA', { timeZone: C.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  .format(start).split('-').map(Number);
const dow = new Date(Date.UTC(y, mo - 1, dd)).getUTCDay();
const dateDots = `${pad(dd)} · ${pad(mo)} · ${y}`;

// ponytail: month/weekday names hardcoded per language, many browsers ship Intl without 'az'
const ruPlural = new Intl.PluralRules('ru');
const RU_FORM = { one: 0, few: 1, many: 2, other: 2 };
const RU_UNITS = { d: ['день', 'дня', 'дней'], h: ['час', 'часа', 'часов'], m: ['минута', 'минуты', 'минут'], s: ['секунда', 'секунды', 'секунд'] };
const L = {
  ru: {
    weekdays: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
    wd: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    month: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    monthNom: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
    long: (w, d, m, yr) => `${w[0].toUpperCase() + w.slice(1)}, ${d} ${m} ${yr}`,
    unit: (k, v) => RU_UNITS[k][RU_FORM[ruPlural.select(+v)]],
  },
  az: {
    weekdays: ['bazar', 'bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə'],
    wd: ['B.e', 'Ç.a', 'Ç', 'C.a', 'C', 'Ş', 'B'],
    month: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'],
    get monthNom() { return this.month; },
    long: (w, d, m, yr) => `${w[0].toLocaleUpperCase('az') + w.slice(1)}, ${d} ${m} ${yr}`,
    unit: (k) => ({ d: 'gün', h: 'saat', m: 'dəqiqə', s: 'saniyə' })[k],   // Azerbaijani nouns don't change after numbers
  },
};

let lang = 'az';
let T = C.text.az;
let timer;

// ---- Fill the invitation in the chosen language (textContent only, never innerHTML with user data) ----
function apply(chosen) {
  lang = chosen;
  T = C.text[lang];
  const l = L[lang];
  const [groom, bride] = C.names[lang];
  document.documentElement.lang = lang;
  document.title = T.pageTitle;
  const vals = {
    ...T, groom, bride,
    initials: `${groom[0]}&${bride[0]}`,
    dateDots,
    dateLong: l.long(l.weekdays[dow], dd, l.month[mo - 1], y),
    monthYear: `${l.monthNom[mo - 1]} ${y}`,
  };
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = vals[el.dataset.t] ?? ''; });
  $('#map').title = T.mapTitle;

  // personal link: ?to=Name replaces "Qonaq"; Russian drops "Дорогой", which would need the guest's gender
  const to = new URLSearchParams(location.search).get('to');
  if (to) {
    $('#guest').textContent = to.slice(0, 60);
    if (lang === 'ru') $('#dear').remove();
  }

  // Program timeline
  T.program.forEach(({ time, title, who }) => {
    const li = document.createElement('li');
    const t = document.createElement('time');
    t.textContent = time;
    const box = document.createElement('div');
    for (const [cls, val] of [['t-title', title], ['t-who', who]]) {
      if (!val) continue;
      const p = document.createElement('p');
      p.className = cls;
      p.textContent = val;
      box.append(p);
    }
    li.append(t, box);
    $('#timeline').append(li);
  });

  // Venue
  T.events.forEach((ev) => {
    const box = document.createElement('div');
    box.className = 'event';
    for (const [cls, val] of [['e-title', ev.title], ['e-time', ev.time], ['e-place', ev.place], ['e-addr', ev.address]]) {
      if (!val) continue;
      const el = document.createElement('p');
      el.className = cls;
      el.textContent = val;
      box.append(el);
    }
    $('#events').append(box);
  });
  $('#map').src = `https://maps.google.com/maps?q=${encodeURIComponent(C.mapQuery)}&z=15&hl=${lang}&output=embed`;
  $('#directions').href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(C.mapQuery)}`;

  // Calendar (month of the wedding, Monday first)
  const firstDow = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const cells = l.wd.map((d) => `<span class="wd">${d}</span>`);
  for (let i = 0; i < firstDow; i++) cells.push('<span></span>');
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d === dd
      ? `<span class="the-day">${d}<svg viewBox="0 0 60 60" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M44 9C33 2 12 6 7 24c-4 16 8 30 25 29 17-1 25-14 22-29-2-9-10-14-20-14"/></svg></span>`
      : `<span>${d}</span>`);
  }
  $('#cal').innerHTML = cells.join('');

  tick();
  timer = setInterval(tick, 1000);
}

// ---- Step 1: language screen ----
const langScreen = $('#langScreen');
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
  if (langScreen.classList.contains('gone')) return;
  apply(b.dataset.lang);
  langScreen.classList.add('gone');
  setTimeout(() => langScreen.remove(), 900);
}));

// ---- White doves: a flock bursts up from the middle as the curtains part ----
// ponytail: one inline SVG dove, wings flap with CSS, flight paths with the Web Animations API
const WING = 'M132 56C126 38 108 18 74 4c6 8 8 12 6 16 8 2 12 6 10 10 8 2 12 6 10 10 8 2 10 8 8 12 4 4 2 8-4 10Z';
// wings drawn 1.25× around the shoulder (126,58); CSS flaps them around the same point
const DOVE = `<svg viewBox="0 0 190 100"><g class="wing far"><path transform="translate(144 52) scale(1.12) translate(-126 -58)" d="${WING}"/></g>
<path class="tail" d="M62 64 18 50q-7 6 2 10-10 6 0 10-6 8 4 8l38-2Z"/>
<path class="body" d="M44 64c16-6 36-10 56-10 16 0 28-4 38-10 6-6 16-8 24-4 6 3 8 8 6 12l12 3-13 2c-3 5-9 9-15 13-10 10-28 16-48 16-18 0-34-6-46-12Z"/>
<circle cx="158" cy="46" r="2" fill="#5f5873"/><g class="wing near"><path transform="translate(126 58) scale(1.25) translate(-126 -58)" d="${WING}"/></g></svg>`;
// white heart, drawn in code like the doves
const HEART = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 22"><path d="M12 21C5 15.5 1 12 1 7a5.5 5.5 0 0 1 11-1.5A5.5 5.5 0 0 1 23 7c0 5-4 8.5-11 14Z" fill="#fff" stroke="#cfc9dc" stroke-width=".8"/></svg>');
function releaseDoves() {
  if (rm) return;
  const box = $('#doves');
  const W = innerWidth;
  const H = innerHeight;
  for (let i = 0; i < 9; i++) {
    const dir = i % 2 ? 1 : -1;                     // alternate left / right
    const size = 64 + Math.random() * 50;
    const d = document.createElement('div');
    d.className = 'dove';
    d.innerHTML = DOVE;                             // static markup, no user data
    d.style.width = `${size}px`;
    d.style.marginLeft = `${-size / 2}px`;
    d.style.setProperty('--flap', `${0.32 + Math.random() * 0.16}s`);
    if (dir < 0) d.firstChild.style.transform = 'scaleX(-1)';
    box.append(d);
    const sx = (Math.random() - 0.5) * 70;
    const sy = (Math.random() - 0.5) * 50;
    const ex = dir * (0.3 + Math.random() * 0.45) * W;
    const ey = -(0.7 + Math.random() * 0.35) * H;
    const tilt = -dir * (14 + Math.random() * 12);   // nose up, toward its side
    d.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(.45) rotate(0deg)`, opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { transform: `translate(${ex * 0.4}px, ${ey * 0.38 - 30}px) scale(.95) rotate(${tilt}deg)`, offset: 0.5 },
      { transform: `translate(${ex}px, ${ey}px) scale(1.5) rotate(${tilt * 1.3}deg)`, opacity: 1 },
    ], { duration: 2800 + Math.random() * 900, delay: 120 + i * 110, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'both' })
      .onfinish = () => d.remove();
  }
  // a burst of small white hearts rising with the doves
  for (let i = 0; i < 16; i++) {
    const h = document.createElement('img');
    h.className = 'heart-pop';
    h.src = HEART;
    h.alt = '';
    const size = 14 + Math.random() * 18;
    h.style.width = `${size}px`;
    h.style.marginLeft = `${-size / 2}px`;
    box.append(h);
    const ex = (Math.random() - 0.5) * W * 0.9;
    const ey = -(0.35 + Math.random() * 0.5) * H;
    const r = (Math.random() - 0.5) * 50;
    h.animate([
      { transform: 'translate(0, 0) scale(.3)', opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: `translate(${ex}px, ${ey}px) scale(1) rotate(${r}deg)`, opacity: 0 },
    ], { duration: 2600 + Math.random() * 1200, delay: 200 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' })
      .onfinish = () => h.remove();
  }
}

// ---- Step 2, opening: curtains part, doves fly, camera flies through the floral arch into the scene ----
const gate = $('#gate');
const audio = $('#audio');
const musicBtn = $('#music');
function openInvite() {
  if (gate.classList.contains('open')) return;
  gate.classList.add('open');
  document.body.classList.add('revealing');
  window.scrollTo(0, 0);
  releaseDoves();
  setTimeout(() => document.body.classList.add('revealed'), rm ? 0 : 3000);
  setTimeout(() => {
    document.body.classList.remove('locked');
    gate.remove();
    $('#floralGate').remove();
  }, rm ? 300 : 4000);
  if (C.music) {   // the tap is the user gesture browsers require for audio
    audio.src = C.music;
    audio.volume = 0.7;
    musicBtn.hidden = false;
    audio.play().catch(() => {});
  }
}
$('#open').addEventListener('click', openInvite);
musicBtn.addEventListener('click', () => (audio.paused ? audio.play() : audio.pause()));
audio.addEventListener('play', () => { musicBtn.classList.add('playing'); musicBtn.ariaLabel = T.musicOff; });
audio.addEventListener('pause', () => { musicBtn.classList.remove('playing'); musicBtn.ariaLabel = T.musicOn; });

// ---- Petals ----
// ponytail: 14 CSS-animated imgs; canvas only if you want hundreds
const petals = $('.petals');
for (let i = 0; i < 18; i++) {
  const p = document.createElement('img');
  p.src = i % 3 === 2 ? HEART : `assets/petal-${1 + Math.floor(Math.random() * 6)}.webp`;   // every third one is a white heart
  if (i % 3 === 2) p.className = 'heart';
  p.alt = '';
  const size = 14 + Math.random() * 14;
  Object.assign(p.style, {
    left: `${Math.random() * 100}%`,
    width: `${size}px`,
    animationDuration: `${10 + Math.random() * 9}s`,
    animationDelay: `${-Math.random() * 18}s`,
  });
  p.style.setProperty('--x', `${(Math.random() - 0.5) * 220}px`);
  petals.append(p);
}

// ---- Countdown ----
function set(id, v) {
  const el = $(id);
  el.nextElementSibling.textContent = L[lang].unit(id[1], v);
  if (el.textContent === String(v)) return;
  el.textContent = v;
  if (!rm) el.animate([{ transform: 'translateY(-55%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' });
}
function tick() {
  const ms = start - Date.now();
  if (ms <= 0) {
    const p = document.createElement('p');
    p.className = 'verse';
    p.style.margin = '0 auto';
    p.textContent = T.married;
    $('#timer').replaceWith(p);
    return clearInterval(timer);
  }
  set('#d', Math.floor(ms / 864e5));
  set('#h', pad(Math.floor(ms / 36e5) % 24));
  set('#m', pad(Math.floor(ms / 6e4) % 60));
  set('#s', pad(Math.floor(ms / 1e3) % 60));
}
