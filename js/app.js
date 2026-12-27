import { suggestInstall } from './modules/install.js';
import { BADGES, TIERS, CURRENCY, levelOf } from './data/gameData.js';
import { loadIndex } from './modules/content.js';
import { audio, MUSIC_TRACKS } from './modules/audio.js';
import { renderLessons, renderQuizzes, renderDaily, studied } from './modules/lessons.js';
import { renderBudget } from './modules/economy.js';
import { renderProfile, renderPublic } from './modules/profile.js';
import { renderPractice, renderInvest } from './modules/sim.js';
import { renderLearn } from './modules/path.js';
import { heartsNow, GOAL_XP } from './modules/hearts.js';
import { startTutorial } from './modules/tutorial.js';
import { icon } from './modules/icons.js';
import { pennySvg, pennyTalk } from './modules/mascot.js';
import { renderLeaderboard } from './modules/leaderboard.js';
import { getLanguage, setLanguage, LANGUAGES, t } from './modules/i18n.js';

const KEY = 'lifelaunch.v1';
const fresh = () => ({ name: 'Player One', avatar: { skin: 'warm', hairStyle: 'swoop', hairColor: 'espresso', outfitStyle: 'hoodie', outfitColor: 'lagoon' }, cash: 500, savings: 0, xp: 0, streak: 0, lastDay: null, lessons: {}, quizResults: {}, studied: {}, path: {}, hearts: 5, heartsAt: Date.now(), goal: null, badges: [], month: 1, draft: null, daily: null, dailyDone: 0, dailyVaults: 0, gardenItems: [], gardenTheme: 'meadow', gardenDecoration: '', perfects: 0, testNoticeSeen: false, tutorialSeen: false, tutorialDone: false, bestScore: 0, history: [] });
const load = () => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); } };
const state = load();
const cloudState = { ready: false, connecting: true, user: null, status: 'Guest progress is saved on this device.', conflict: null };
let cloudApi = null, cloudSaveTimer = 0;

const stableValue = value => Array.isArray(value) ? value.map(stableValue)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])])) : value;
const stableJson = value => JSON.stringify(stableValue(value));
const syncMarkerKey = uid => `lifelaunch.v1.synced.${uid}`;
function saveLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
  catch { toast('Progress could not be saved in this browser', 'bad'); return false; }
}
function save() {
  saveLocal();
  if (!cloudApi || !cloudState.user || !cloudState.ready || cloudState.conflict) return;
  clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(async () => {
    const uid = cloudState.user?.uid; if (!uid || cloudState.conflict) return;
    const snapshot = JSON.parse(JSON.stringify(state)); cloudState.status = 'Syncing your progress…';
    try {
      await cloudApi.writeProgress(uid, snapshot);
      localStorage.setItem(syncMarkerKey(uid), stableJson(snapshot));
      cloudState.status = 'Synced to your account';
    } catch (error) {
      console.error('LifeLaunch cloud save failed:', error);
      cloudState.status = 'Cloud sync failed. Your device save is safe.';
    }
    if (current() === 'profile') route();
  }, 650);
}

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => CURRENCY + Math.round(n).toLocaleString();
const day = off => { const d = new Date(); d.setDate(d.getDate() + off); return d.toLocaleDateString('en-CA'); };
const THEME_KEY = 'll.theme';
let darkTheme = localStorage.getItem(THEME_KEY) === 'dark';
document.documentElement.dataset.theme = darkTheme ? 'dark' : 'light';

function toast(msg, kind = '') {
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = msg;
  $('#toasts').append(el); setTimeout(() => el.remove(), 3200);
}
const celebrationQueue = [];
let activeCelebration = false;
function celebrate({ type, kicker, title, body, reward }) {
  celebrationQueue.push({ type, kicker, title, body, reward });
  if (activeCelebration) return;
  const next = celebrationQueue.shift(); if (!next) return;
  activeCelebration = true;
  const previousFocus = document.activeElement;
  const overlay = document.createElement('div'); overlay.className = `celebration-overlay celebration-${next.type}`;
  overlay.innerHTML = `<section class="celebration-card" role="dialog" aria-modal="true" aria-labelledby="celebration-title">
    <div class="celebration-burst" aria-hidden="true">${Array.from({ length: 24 }, (_, n) => { const angle = n * Math.PI / 12, radius = 95 + (n % 4) * 35; return `<i style="--i:${n};--h:${(n * 47) % 360};--dx:${Math.cos(angle) * radius}px;--dy:${Math.sin(angle) * radius}px"></i>`; }).join('')}</div>
    <div class="celebration-emblem" aria-hidden="true">${next.type === 'level' ? `<span class="level-orbit"></span><b>${next.reward}</b>` : next.type === 'streak' ? '<span class="streak-flame">🔥</span><b>' + next.reward + '</b>' : next.type === 'badge' ? `<span class="badge-icon">${next.reward}</span>` : `<span class="milestone-symbol">✦</span><b>${next.reward}</b>`}</div>
    <span class="celebration-kicker">${next.kicker}</span><h2 id="celebration-title">${next.title}</h2><p>${next.body}</p>
    <button type="button" class="btn primary celebration-continue">Let’s go ${icon('arrow',17)}</button>
  </section>`;
  document.body.append(overlay);
  let closing = false;
  const finish = () => {
    if (closing) return; closing = true;
    document.removeEventListener('keydown', onKey); overlay.classList.add('celebration-exit');
    setTimeout(() => { overlay.remove(); activeCelebration = false; if (previousFocus?.isConnected) previousFocus.focus(); const queued = celebrationQueue.shift(); if (queued) celebrate(queued); }, 220);
  };
  const onKey = e => { if (e.key === 'Escape') finish(); else if (e.key === 'Tab') { e.preventDefault(); overlay.querySelector('button').focus(); } };
  overlay.addEventListener('click', e => { if (e.target === overlay || e.target.closest('.celebration-continue')) finish(); });
  document.addEventListener('keydown', onKey); requestAnimationFrame(() => { overlay.classList.add('is-visible'); overlay.querySelector('button').focus(); });
}
function applyTheme() {
  document.documentElement.dataset.theme = darkTheme ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', darkTheme ? '#101B20' : '#FFFFFF');
  try { localStorage.setItem(THEME_KEY, darkTheme ? 'dark' : 'light'); } catch { /* preference is still applied for this page */ }
  document.querySelectorAll('#theme-toggle,#theme-toggle-menu').forEach(button => {
    const label = darkTheme ? 'Switch to light theme' : 'Switch to dark theme';
    button.setAttribute('aria-label', label); button.setAttribute('title', label); button.setAttribute('aria-pressed', String(darkTheme));
    const graphic = button.querySelector('.theme-icon'); if (graphic) graphic.innerHTML = icon(darkTheme ? 'sun' : 'moon', 18);
    const text = button.querySelector('.theme-label'); if (text) text.textContent = darkTheme ? 'Light theme' : 'Dark theme';
  });
}
applyTheme();

function derive(s) {
  const level = levelOf(s.xp), base = (level - 1) ** 2 * 60, next = level ** 2 * 60;
  const tier = [...TIERS].reverse().find(t => level >= t.min).name;
  return { level, tier, pct: Math.round((s.xp - base) / (next - base) * 100), toNext: next - s.xp, netWorth: s.cash + s.savings };
}

function trackGoal(gain) { // daily XP goal, with a small cash bonus the first time it is reached each day
  const t = day(0);
  if (state.goal?.day !== t) state.goal = { day: t, xp: 0, done: false };
  state.goal.xp += gain;
  if (!state.goal.done && state.goal.xp >= GOAL_XP) { state.goal.done = true; state.cash += 20; toast('Daily goal reached! +20 cash', 'gold'); audio.play('goal'); celebrate({ type: 'goal', kicker: 'DAILY GOAL COMPLETE', title: 'You showed up for yourself!', body: 'That steady effort adds up. Your daily reward is ready.', reward: '+20' }); }
}

function update(fn) {
  const before = levelOf(state.xp), xp0 = state.xp;
  fn(state);
  if (state.xp > xp0) trackGoal(state.xp - xp0);
  for (const b of BADGES) if (!state.badges.includes(b.id) && b.test(state)) {
    state.badges.push(b.id); toast(`Badge unlocked: ${b.name}`, 'gold'); audio.play('badge'); celebrate({ type: 'badge', kicker: 'BADGE UNLOCKED', title: b.name, body: b.desc, reward: b.icon });
  }
  if (levelOf(state.xp) > before) { const level = levelOf(state.xp); audio.play('levelup'); celebrate({ type: 'level', kicker: 'LEVEL UP', title: `You reached Level ${level}!`, body: 'Your money skills are growing. Keep building that momentum.', reward: level }); }
  save(); renderHud();
}

const savedLanguage = getLanguage();
const preferredLanguage = navigator.languages?.some(value => /^fr(?:-|$)/i.test(value)) ? 'fr' : 'en';
let language = savedLanguage || preferredLanguage;
let languageChosen = Boolean(savedLanguage);
document.documentElement.lang = language;
const ctx = { state, update, toast, esc, money, derive, audio, t: value => t(value, language), get language() { return language; }, setLanguage: value => { language = setLanguage(value); languageChosen = true; route(); } };
ctx.cloud = {
  state: cloudState,
  createAccount: (...args) => cloudApi?.createAccount(...args),
  signIn: (...args) => cloudApi?.signIn(...args),
  signInWithGoogle: () => cloudApi?.signInWithGoogle(),
  signOut: () => cloudApi?.signOutAccount(),
  deleteProgress: uid => cloudApi?.deleteProgress(uid),
  watchLeaderboard: (...args) => cloudApi?.watchLeaderboard(...args),
  useCloud: () => resolveCloudConflict(true),
  useDevice: () => resolveCloudConflict(false)
};

async function applyCloudProgress(progress, uid) {
  Object.assign(state, fresh(), progress);
  saveLocal();
  localStorage.setItem(syncMarkerKey(uid), stableJson(progress));
  cloudState.conflict = null; cloudState.status = 'Synced to your account';
  renderHud(); route();
}

async function resolveCloudConflict(useCloud) {
  const user = cloudState.user, conflict = cloudState.conflict;
  if (!user || !conflict) return;
  cloudState.status = 'Syncing your progress…';
  try {
    if (useCloud) await applyCloudProgress(conflict.remote, user.uid);
    else {
      const local = JSON.parse(JSON.stringify(state));
      await cloudApi.writeProgress(user.uid, local);
      localStorage.setItem(syncMarkerKey(user.uid), stableJson(local));
      cloudState.conflict = null; cloudState.status = 'Synced to your account'; route();
    }
  } catch (error) {
    console.error('LifeLaunch cloud save selection failed:', error);
    cloudState.status = 'Could not sync yet. Your device save is safe.'; route();
  }
}

async function handleCloudAuth(user) {
  cloudState.user = user; cloudState.ready = true; cloudState.conflict = null;
  if (!user) {
    cloudState.status = 'Guest progress is saved on this device.';
    if (current() === 'profile') route();
    return;
  }
  cloudState.status = 'Checking your cloud save…';
  if (current() === 'profile') route();
  try {
    const remote = await cloudApi.readProgress(user.uid);
    const local = JSON.parse(localStorage.getItem(KEY) || JSON.stringify(fresh()));
    if (!remote) {
      await cloudApi.writeProgress(user.uid, local);
      localStorage.setItem(syncMarkerKey(user.uid), stableJson(local));
      cloudState.status = 'Your device progress is now synced';
    } else {
      const localText = stableJson(local), remoteText = stableJson(remote);
      const marker = localStorage.getItem(syncMarkerKey(user.uid));
      if (localText === remoteText) {
        localStorage.setItem(syncMarkerKey(user.uid), remoteText); cloudState.status = 'Synced to your account';
      } else if (marker && localText === marker) {
        await applyCloudProgress(remote, user.uid);
      } else if (marker && remoteText === marker) {
        await cloudApi.writeProgress(user.uid, local);
        localStorage.setItem(syncMarkerKey(user.uid), localText); cloudState.status = 'Synced your offline progress';
      } else {
        cloudState.conflict = { remote };
        cloudState.status = 'Choose which save to keep';
      }
    }
  } catch (error) {
    console.error('LifeLaunch cloud sync could not start:', error);
    cloudState.status = 'Cloud unavailable. Your device save is safe.';
  }
  if (current() === 'profile') route();
}

async function connectFirebase() {
  try {
    cloudApi = await import('./modules/firebase.js');
    cloudState.connecting = false;
    cloudApi.watchAuth(handleCloudAuth);
  } catch (error) {
    console.error('Firebase could not be initialized:', error);
    cloudState.connecting = false; cloudState.ready = true; cloudState.status = 'Cloud sign-in could not start. Guest mode is still available.';
    if (current() === 'profile') route();
  }
}
let tourOn = false;
let streakCelebration = false;
ctx.tour = () => { if (tourOn) return; tourOn = true; startTutorial(ctx, { onHandoff: () => { tourOn = false; }, onClose: () => { tourOn = false; route(); } }); };
ctx.giftTour = () => { if (tourOn || state.tutorialDone) return; tourOn = true; startTutorial(ctx, { phase: 'gift', onClose: () => { tourOn = false; if (current() !== 'dashboard') location.hash = '#/dashboard'; else route(); } }); };
const ROUTES = {
  dashboard: { label: 'Home', fn: renderDashboard },
  learn: { label: 'Learn', fn: renderLearn },
  practice: { label: 'Practice', fn: renderPractice },
  lessons: { label: 'Library', fn: renderLessons },
  daily: { label: 'Daily', fn: renderDaily, hidden: true },
  budget: { label: 'Budget', fn: renderBudget, hidden: true },
  invest: { label: 'Invest', fn: renderInvest, hidden: true },
  world: { label: 'World', fn: async (root, ctx) => {
    const rid = root.dataset.rid;
    const { renderWorld } = await import('./modules/world-preview.js');
    if (root.dataset.rid === rid) renderWorld(root, ctx);
  } },
  profile: { label: 'Profile', fn: renderProfile },
  leaderboard: { label: 'Leaderboard', fn: renderLeaderboard }
};
const current = () => (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/')[0];

function renderHud() {
  const d = derive(state), cur = { daily: 'practice', budget: 'practice', invest: 'practice', quizzes: 'lessons' }[current()] || current();
  const navIcons = { dashboard: 'home', learn: 'route', practice: 'game', lessons: 'book', world: 'sparkles', profile: 'user', leaderboard: 'trophy' };
  const menuItems = Object.entries(ROUTES).filter(([, r]) => !r.hidden);
  const mobileLink = (key, label, glyph, detail, tone) => `<a class="mobile-menu-item ${tone} ${key === cur ? 'is-current' : ''}" href="#/${key}" ${key === cur ? 'aria-current="page"' : ''}><span class="mobile-menu-icon">${icon(glyph,22)}</span><span class="mobile-menu-copy"><strong>${label}</strong><small>${detail}</small></span>${icon('arrow',17)}</a>`;
  $('#hud').innerHTML = `<a class="brand" href="#/dashboard"><img class="brand-logo" src="assets/logo/LogoIcon.webp" alt="" width="36" height="36"><span>LifeLaunch</span></a>
  <nav class="tabs" aria-label="${ctx.t('Main')}">${menuItems.map(([k, r]) => `<a class="tab" href="#/${k}" ${k === cur ? 'aria-current="page"' : ''}>${icon(navIcons[k],18)}<span>${ctx.t(r.label)}</span></a>`).join('')}</nav>
  <button class="nav-toggle" id="nav-toggle" type="button" aria-label="${ctx.t('Open navigation menu')}" aria-expanded="false" aria-controls="mobile-menu"><span></span><span></span><span></span></button>
  <div class="hud-stats"><span class="chip hearts" title="Hearts">♥ ${heartsNow(state)}</span><span class="chip cash">${money(state.cash)}</span><span class="chip xp hud-xp"><b>Lv ${d.level}</b>${state.xp} XP</span>
  <details class="music-settings ${audio.musicEnabled ? 'music-on' : ''}"><summary class="icon music-summary" title="Music settings" aria-label="Music settings">${icon('music',18)}</summary><div class="music-panel"><label class="music-switch"><span><b>Menu music</b><small>Choose a soundtrack</small></span><input id="music-toggle" type="checkbox" ${audio.musicEnabled ? 'checked' : ''}></label><div class="music-track-picker"><span class="music-picker-label">YOUR SOUNDTRACK</span><div class="music-track-list" role="group" aria-label="Choose menu music">${MUSIC_TRACKS.map(track => `<button type="button" class="music-track-choice" data-music-track="${track.id}" aria-pressed="${audio.musicTrackId === track.id}"><span class="music-track-number">${track.id.slice(-1)}</span><span class="music-track-copy"><b>${track.name}</b><small>${audio.loadedMusicTracks.has(track.id) ? 'Ready to play' : 'Tap to download'}</small></span>${audio.musicTrackId === track.id ? icon('check',15) : ''}</button>`).join('')}</div></div><label class="music-volume"><span>Volume</span><input id="music-volume" type="range" min="0" max="0.35" step="0.01" value="${audio.musicVolume}"></label><small class="music-hint">Only a chosen soundtrack downloads. Music pauses during lessons.</small></div></details>
  <button class="icon theme-toggle" id="theme-toggle" title="${darkTheme ? 'Switch to light theme' : 'Switch to dark theme'}" aria-label="${darkTheme ? 'Switch to light theme' : 'Switch to dark theme'}" aria-pressed="${darkTheme}"><span class="theme-icon">${icon(darkTheme ? 'sun' : 'moon',18)}</span></button><button class="icon" id="mute" title="${audio.muted ? 'Turn sound on' : 'Turn sound off'}" aria-label="${audio.muted ? 'Turn sound on' : 'Turn sound off'}" aria-pressed="${audio.muted}">${icon(audio.muted ? 'volumeX' : 'volume',18)}</button></div>
  <div class="mobile-menu" id="mobile-menu" hidden>
    <button class="mobile-menu-scrim" type="button" data-menu-close aria-label="Close navigation menu"></button>
    <section class="mobile-menu-panel" role="dialog" aria-modal="true" aria-label="LifeLaunch navigation">
      <div class="menu-grabber" aria-hidden="true"></div>
      <div class="mobile-menu-heading"><div><span class="section-kicker">${ctx.t('Your next move')}</span><h2>${ctx.t('Where to?')}</h2></div><span class="menu-level">${icon('sparkles',15)} LV ${d.level}</span></div>
      <nav class="mobile-menu-grid" aria-label="${ctx.t('Main navigation')}">${mobileLink('dashboard',ctx.t('Home'),'home',ctx.t('Your launchpad'),'menu-home')}${mobileLink('learn',ctx.t('Learn'),'route',ctx.t('Pick up your path'),'menu-learn')}${mobileLink('practice',ctx.t('Practice'),'game',ctx.t('Play and build skills'),'menu-practice')}${mobileLink('lessons',ctx.t('Library'),'book',ctx.t('Browse all lessons'),'menu-library')}${mobileLink('world',ctx.t('Your World'),'sparkles',ctx.t('Explore your little neighborhood'),'menu-world')}${mobileLink('profile',ctx.t('Profile'),'user',ctx.t('Your progress and badges'),'menu-profile')}${mobileLink('leaderboard',ctx.t('Leaderboard'),'trophy',ctx.t('See how you rank'),'menu-leaderboard')}</nav>
      <div class="mobile-quick-title"><span class="section-kicker">${ctx.t('Quick plays')}</span><span>${ctx.t('Little wins, right now')}</span></div>
      <div class="mobile-quick-links"><a href="#/daily" class="quick-link">${icon('trophy',18)} ${ctx.t('Mystery vault')} ${icon('arrow',15)}</a><a href="#/budget" class="quick-link">${icon('wallet',18)} ${ctx.t('Budget month')} ${icon('arrow',15)}</a><a href="#/invest" class="quick-link">${icon('chart',18)} ${ctx.t('Invest years')} ${icon('arrow',15)}</a></div>
      <div class="mobile-menu-footer"><span class="menu-spark">${icon('sparkles',16)}</span><span>${ctx.t('Small steps. Big future energy.')}</span><span class="menu-xp">${state.xp} XP</span><button class="menu-theme-toggle" id="theme-toggle-menu" type="button" aria-label="${ctx.t(darkTheme ? 'Switch to light theme' : 'Switch to dark theme')}" aria-pressed="${darkTheme}"><span class="theme-icon">${icon(darkTheme ? 'sun' : 'moon',17)}</span><span class="theme-label">${ctx.t(darkTheme ? 'Light theme' : 'Dark theme')}</span></button><button class="menu-language-toggle" type="button" data-open-language>${ctx.t('Language')}: ${language.toUpperCase()}</button></div>
    </section>
  </div>`;
  // Keep the fixed sheet outside the sticky, backdrop-filtered header. A filtered
  // ancestor becomes the containing block for fixed descendants in modern browsers.
  document.body.append($('#mobile-menu'));
}

function showLanguagePrompt(force = false) {
  if ((!force && languageChosen) || document.querySelector('.language-setup-overlay')) return;
  const overlay = document.createElement('div'); overlay.className = 'language-setup-overlay';
  overlay.innerHTML = `<section class="language-setup-card" role="dialog" aria-modal="true" aria-labelledby="language-setup-title" aria-describedby="language-setup-copy"><span class="language-setup-mark" aria-hidden="true">文</span><span class="section-kicker">LIFELAUNCH</span><h1 id="language-setup-title">${ctx.t('Choose your language')}</h1><p id="language-setup-copy">${ctx.t('You can change this later in your profile settings.')}</p><div class="language-setup-options" role="group" aria-label="${ctx.t('Select a language to get started')}">${LANGUAGES.map(item => `<button type="button" class="language-setup-option ${language === item.id ? 'is-selected' : ''}" data-set-language="${item.id}" aria-pressed="${language === item.id}"><span aria-hidden="true">${item.flag}</span><span>${item.native}</span><span aria-hidden="true">→</span></button>`).join('')}</div><p class="language-setup-note"><strong>${ctx.t('French interface beta')}</strong><br>${ctx.t('Some lesson explanations and quiz questions are still in English.')}</p>${force ? `<button type="button" class="language-setup-cancel" data-close-language>${ctx.t('Not now')}</button>` : ''}</section>`;
  document.body.append(overlay);
  const hud = $('#hud'), view = $('#view'); hud?.setAttribute('inert', ''); view?.setAttribute('inert', ''); document.body.classList.add('language-setup-open');
  const choose = value => {
    language = setLanguage(value); languageChosen = true; overlay.remove(); hud?.removeAttribute('inert'); view?.removeAttribute('inert'); document.body.classList.remove('language-setup-open'); route();
  };
  overlay.addEventListener('click', event => { const button = event.target.closest('[data-set-language]'); if (button) choose(button.dataset.setLanguage); if (event.target.closest('[data-close-language]')) { overlay.remove(); hud?.removeAttribute('inert'); view?.removeAttribute('inert'); document.body.classList.remove('language-setup-open'); } });
  overlay.querySelector(`[data-set-language="${language}"]`)?.focus();
}

function closeMobileMenu(restoreFocus = false) {
  const menu = $('#mobile-menu'), toggle = $('#nav-toggle');
  if (!menu || menu.hidden) return;
  menu.classList.remove('is-open'); document.body.classList.remove('menu-open');
  toggle?.classList.remove('is-open'); toggle?.setAttribute('aria-expanded', 'false'); toggle?.setAttribute('aria-label', 'Open navigation menu');
  setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 320);
  if (restoreFocus) toggle?.focus();
}

async function renderDashboard(root) {
  const rid = root.dataset.rid; let idx = null;
  try { idx = await loadIndex(); } catch { /* shown as a message below */ }
  if (root.dataset.rid !== rid) return;
  const celebrateStreak = streakCelebration;
  streakCelebration = false;
  const d = derive(state), C = 326.7;
  const all = idx ? idx.tracks.flatMap(t => t.lessons.map((l, i) => ({ ...l, open: i === 0 || studied(state, t.lessons[i - 1].id) }))) : [];
  const doneN = all.filter(l => studied(state, l.id)).length;
  const next = all.find(l => !studied(state, l.id) && l.open);
  const earned = BADGES.filter(b => state.badges.includes(b.id)), dailyDone = state.daily?.day === day(0);
  const gl = state.goal?.day === day(0) ? state.goal : { xp: 0, done: false };
  const pennyLines = !next && idx
    ? ['You cleared every lesson—what a milestone!', 'Look at all the money skills you’ve built. Brilliant work!', 'Every lesson complete! Your next adventure is around the corner.']
    : gl.done
      ? ['Daily goal reached! You showed up for yourself today.', 'Goal complete—look at you building good habits!', 'You made today count. Penny is proud of you!']
      : state.streak > 1
        ? [`${state.streak} days in a row—keep that lovely rhythm going!`, 'Your streak is growing, one small step at a time.', 'A little learning each day really adds up.']
        : ['Take it one short lesson at a time. You’ve got this!', 'Ready when you are—let’s make one money idea click.', 'Small steps today, stronger money choices tomorrow.', 'Pick up one useful idea to take into your day.', 'A few minutes of learning can make future-you smile.', 'No rush. We’ll make progress one clear step at a time.', 'Your next win could be just one lesson away.'];
  const pennyTip = pennyLines[Math.floor(Math.random() * pennyLines.length)];
  const lessonPct = idx?.total ? Math.round(doneN / idx.total * 100) : 0;
  root.innerHTML = `<div class="stack dashboard">
  <section class="hero dashboard-hero"><div class="hero-copy"><span class="hero-eyebrow"><i aria-hidden="true">✦</i> ${ctx.t('YOUR MONEY JOURNEY')}</span><h1>${ctx.t('Welcome back,')} ${esc(state.name)} <span class="hero-wave" aria-hidden="true">✦</span></h1><p class="lede">${ctx.t('Every small lesson is a step toward a more confident future.')}</p><a class="btn hero-cta" href="#/learn">${ctx.t('Continue learning')} <span aria-hidden="true">→</span></a></div>
    <div class="hero-progress"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52"/>
    <circle class="ring-fill" id="rf" cx="60" cy="60" r="52" style="stroke-dasharray:${C};stroke-dashoffset:${C}"/></svg>
    <div class="ring-core"><strong>${d.level}</strong><span>${d.tier}</span></div></div><div class="hero-progress-copy"><span>LEVEL ${d.level}</span><strong>${d.toNext} XP to level ${d.level + 1}</strong><div class="bar"><i style="width:${d.pct}%"></i></div></div></div>
    <div class="hero-orbit hero-orbit-one" aria-hidden="true">✦</div><div class="hero-orbit hero-orbit-two" aria-hidden="true">●</div></section>
  <aside class="tester-community"><span class="tester-community-icon" aria-hidden="true">${icon('messageCircle',21)}</span><div class="tester-community-copy"><span class="section-kicker">${ctx.t('LIFELAUNCH TESTERS')}</span><strong>${ctx.t('Help shape what we build next.')}</strong><p>${ctx.t('Join the optional WhatsApp group for test updates, feedback, and behind-the-scenes progress.')}</p></div><a class="tester-community-link" href="https://chat.whatsapp.com/EC70BqrRPX145Da51xxDFn" target="_blank" rel="noopener noreferrer">${ctx.t('Join the WhatsApp group')} <span aria-hidden="true">↗</span></a></aside>
  <div class="tiles dashboard-tiles"><div class="tile gold"><span><i class="tile-icon">${icon('wallet',19)}</i> ${ctx.t('CASH WALLET')}</span><strong>${money(state.cash)}</strong><small>${ctx.t('Your learning wallet')}</small></div>
    <div class="tile violet"><span><i class="tile-icon">${icon('chart',19)}</i> ${ctx.t('NET WORTH')}</span><strong>${money(d.netWorth)}</strong><small>${ctx.t('Cash + savings')}</small></div>
    <div class="tile coral streak-card ${celebrateStreak ? 'streak-ignite' : ''}"><span><i class="tile-icon">${icon('flame',19)}</i> ${ctx.t('DAILY STREAK')}</span><strong>${state.streak} ${state.streak === 1 ? (language === 'fr' ? 'jour' : 'day') : (language === 'fr' ? 'jours' : 'days')}</strong><small>${celebrateStreak ? (state.streak > 1 ? 'Streak kept alive today!' : 'Your new streak starts today!') : ctx.t('Keep your rhythm going')}</small></div>
    <div class="tile mint"><span><i class="tile-icon">${icon('cap',19)}</i> ${ctx.t('LESSONS FINISHED')}</span><strong>${all.filter(l => studied(state, l.id)).length}<em> / ${idx ? idx.total : '–'}</em></strong><small>${lessonPct}% ${ctx.t('of your path explored')}</small></div></div>
  <div class="grid dashboard-panels">
  <section class="card daily-goal-card"><div class="panel-heading"><span class="panel-icon goal-icon">${icon('target',21)}</span><h2>${ctx.t('Daily goal')}</h2><span class="reward-pill">+${GOAL_XP} XP</span></div><p>${gl.done ? ctx.t('Goal reached. Nice work!') : ctx.t('A little progress today goes a long way.')}</p><div class="bar goal-bar" role="progressbar" aria-label="${ctx.t('Daily goal')}" aria-valuenow="${Math.min(gl.xp, GOAL_XP)}" aria-valuemin="0" aria-valuemax="${GOAL_XP}"><i style="width:${Math.min(100, gl.xp / GOAL_XP * 100)}%"></i></div><small class="goal-caption">${gl.xp} of ${GOAL_XP} XP ${gl.done ? 'earned today — you did it!' : ctx.t('earned today')}</small><div class="goal-status ${gl.done ? 'complete' : ''}"><span>${icon(gl.done ? 'check' : 'sparkles',16)}</span>${gl.done ? ctx.t('You showed up for yourself today.') : ctx.t('Complete a lesson or practice to reach your goal.')}</div></section>
  <section class="card next-card"><div class="panel-heading"><span class="next-penny" aria-hidden="true">${pennySvg('penny-dashboard')}</span><span class="section-kicker">PENNY’S PICK</span><span class="time-pill">5 min</span></div>${next
    ? `<h2>${next.title}</h2><p>${next.blurb}</p><p class="penny-tip penny-talk">${pennyTalk(pennyTip)}</p><a class="btn primary next-cta" href="#/learn">Continue your path ${icon('arrow',18)}</a>`
    : idx ? `<h2>Ready for your next milestone?</h2><p>All lessons cleared. Close more budget months to keep growing your net worth.</p><a class="btn primary next-cta" href="#/budget">Plan month ${state.month} ${icon('arrow',18)}</a>`
    : '<p>Lessons could not load. Check your connection and refresh.</p>'}</section>
  <section class="card challenge-card"><div class="panel-heading"><span class="panel-icon challenge-icon">${icon('trophy',20)}</span><h2>Mystery vault</h2><span class="bonus-pill">BONUS XP</span></div><strong class="challenge-title">${dailyDone ? 'Vault opened today!' : 'A little mystery awaits'}</strong><p>${dailyDone ? 'A fresh vault arrives tomorrow.' : 'Solve three quick money questions to earn bonus XP and cash.'}</p>${dailyDone ? `<div class="challenge-done">${icon('check',16)} Today’s reward collected</div>` : `<a class="btn challenge-cta" href="#/daily">Open today’s vault ${icon('arrow',18)}</a>`}</section></div>
  <section class="dashboard-badges"><div class="section-title-row"><div><span class="section-kicker">MILESTONES</span><h2>Your badges</h2></div><a href="#/profile" class="text-link">View profile →</a></div>${earned.length
    ? `<div class="badges">${earned.map(b => `<div class="badge"><i>${b.icon}</i><div>${b.name}<small>${b.desc}</small></div></div>`).join('')}</div>`
    : '<p class="empty">No badges yet. Finish a lesson to earn your first.</p>'}</section></div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => { const f = $('#rf'); if (f) f.style.strokeDashoffset = C * (1 - d.pct / 100); }));
}

function showTestNotice() {
  if (state.testNoticeSeen || current() === 'p' || document.querySelector('.preview-overlay')) return;
  const overlay = document.createElement('div');
  overlay.className = 'preview-overlay';
  overlay.innerHTML = `<section class="preview-card" role="dialog" aria-modal="true" aria-labelledby="preview-title" aria-describedby="preview-summary">
    <div class="preview-mark" aria-hidden="true">${icon('sparkles',25)}</div>
    <span class="preview-badge">${ctx.t('EARLY ACCESS')} <i></i> ${ctx.t('TEST BUILD')}</span>
    <h1 id="preview-title">${ctx.t('You’re trying LifeLaunch early!')}</h1>
    <p id="preview-summary" class="preview-summary">${ctx.t('This is a test version of the platform. A few important things to know before you jump in:')}</p>
    <ul class="preview-facts">
      <li><span class="preview-fact-icon">${icon('device',18)}</span><span><strong>${ctx.t('Guest progress saves in this browser')}</strong><small>${ctx.t('Create an account from your profile to sync your progress and continue on another device.')}</small></span></li>
      <li><span class="preview-fact-icon">${icon('user',18)}</span><span><strong>${ctx.t('Accounts are available')}</strong><small>${ctx.t('Sign in with email or Google whenever you’re ready. You can keep playing as a guest too.')}</small></span></li>
      <li><span class="preview-fact-icon">${icon('shield',18)}</span><span><strong>${ctx.t('Use pretend details')}</strong><small>${ctx.t('LifeLaunch is a learning prototype. Don’t enter sensitive personal or financial information.')}</small></span></li>
    </ul>
    <button class="btn primary preview-continue" type="button">${ctx.t('Got it — show me around')} ${icon('arrow',18)}</button>
    <p class="preview-footnote">${ctx.t('Thanks for helping us test LifeLaunch. Things may change as we build.')}</p>
  </section>`;
  document.body.append(overlay);
  const button = overlay.querySelector('.preview-continue'), hud = $('#hud'), view = $('#view');
  hud?.setAttribute('inert', ''); view?.setAttribute('inert', ''); document.body.classList.add('preview-open');
  const acknowledge = () => {
    document.removeEventListener('keydown', onKey);
    overlay.classList.remove('is-visible');
    state.testNoticeSeen = true; save();
    setTimeout(() => {
      overlay.remove(); hud?.removeAttribute('inert'); view?.removeAttribute('inert'); document.body.classList.remove('preview-open');
      if (!state.tutorialSeen) ctx.tour();
    }, 220);
  };
  const onKey = e => {
    if (e.key === 'Escape') e.preventDefault();
    if (e.key === 'Tab') { e.preventDefault(); button.focus(); }
  };
  button.addEventListener('click', acknowledge, { once: true });
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => { overlay.classList.add('is-visible'); button.focus(); });
}

const ACCOUNT_REMINDER_DISABLED = 'lifelaunch.accountReminder.disabled';
const ACCOUNT_REMINDER_SNOOZE = 'lifelaunch.accountReminder.snoozeUntil';
const ACCOUNT_REMINDER_ATTEMPT = 'lifelaunch.accountReminder.lastAttempt';

function showAccountReminder() {
  if (current() !== 'dashboard' || !cloudApi || !cloudState.ready || cloudState.connecting || cloudState.user || !state.testNoticeSeen) return;
  if (!Object.keys(state.studied || {}).length && !Object.keys(state.quizResults || {}).length) return;
  try {
    if (localStorage.getItem(ACCOUNT_REMINDER_DISABLED) === '1') return;
    if (Date.now() < Number(localStorage.getItem(ACCOUNT_REMINDER_SNOOZE) || 0)) return;
    if (Date.now() - Number(localStorage.getItem(ACCOUNT_REMINDER_ATTEMPT) || 0) < 24 * 60 * 60 * 1000) return;
  } catch { /* Continue with an in-memory reminder if storage is unavailable. */ }
  if (document.querySelector('.preview-overlay,.tour,.world-intro-overlay,.celebration-overlay,.account-reminder-overlay')) return;
  try { localStorage.setItem(ACCOUNT_REMINDER_ATTEMPT, String(Date.now())); } catch {}
  if (Math.random() > .24) return;

  const overlay = document.createElement('div'); overlay.className = 'account-reminder-overlay';
  overlay.innerHTML = `<section class="account-reminder-card" role="dialog" aria-modal="true" aria-labelledby="account-reminder-title" aria-describedby="account-reminder-copy">
    <button class="account-reminder-close" type="button" aria-label="Close reminder">×</button>
    <span class="account-reminder-icon" aria-hidden="true">${icon('cloud',24)}</span><span class="section-kicker">YOUR PROGRESS, READY TO TRAVEL</span>
    <h2 id="account-reminder-title">Keep your progress with you</h2><p id="account-reminder-copy">You’re playing as a guest, so this save lives in this browser. Sign in with email or Google to sync it and pick up on another device.</p>
    <div class="account-reminder-actions"><button class="btn primary" type="button" data-reminder-account>Sign in or create account ${icon('arrow',17)}</button><button class="btn ghost" type="button" data-reminder-later>Maybe later</button><button class="account-reminder-dismiss" type="button" data-reminder-disable>Don’t show this again</button></div>
  </section>`;
  document.body.append(overlay);
  const hud = $('#hud'), view = $('#view'), accountButton = overlay.querySelector('[data-reminder-account]');
  hud?.setAttribute('inert', ''); view?.setAttribute('inert', ''); document.body.classList.add('account-reminder-open');
  let closing = false;
  const close = (choice = 'later') => {
    if (closing) return; closing = true; document.removeEventListener('keydown', onKey);
    try {
      if (choice === 'never') localStorage.setItem(ACCOUNT_REMINDER_DISABLED, '1');
      else localStorage.setItem(ACCOUNT_REMINDER_SNOOZE, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    } catch { /* The reminder can still be dismissed for this visit. */ }
    overlay.classList.remove('is-visible');
    setTimeout(() => {
      overlay.remove(); hud?.removeAttribute('inert'); view?.removeAttribute('inert'); document.body.classList.remove('account-reminder-open');
      if (choice === 'account') location.hash = '#/profile';
    }, 220);
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') { e.preventDefault(); accountButton.focus(); }
  };
  accountButton.addEventListener('click', () => close('account'));
  overlay.querySelector('[data-reminder-later]').addEventListener('click', () => close());
  overlay.querySelector('[data-reminder-disable]').addEventListener('click', () => close('never'));
  overlay.querySelector('.account-reminder-close').addEventListener('click', () => close());
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => { overlay.classList.add('is-visible'); accountButton.focus(); });
}

let rc = 0;
function route() {
  const root = $('#view'), h = location.hash.replace(/^#\/?/, '') || 'dashboard', name = h.split('/')[0];
  document.body.classList.toggle('public', name === 'p');
  document.body.classList.remove('menu-open');
  const leavingSession = document.body.classList.contains('in-session') || document.body.classList.contains('lesson-active');
  document.body.classList.remove('in-session', 'lesson-active');
  if (leavingSession) audio.resumeAfterSession();
  root.onclick = root.oninput = root.onchange = null;
  root.dataset.rid = String(++rc);
  root.innerHTML = '<p class="lede">Loading…</p>';
  const fail = err => { console.error(err); root.innerHTML = '<div class="empty">Something went wrong loading this page.<br><br><button class="btn" onclick="location.reload()">Reload</button></div>'; };
  try {
    if (name === 'p') renderPublic(root, ctx, h.slice(2));
    else { renderHud(); Promise.resolve((ROUTES[name] || ROUTES.dashboard).fn(root, ctx)).catch(fail); }
  } catch (err) { fail(err); }
  window.scrollTo(0, 0);
  if (name !== 'p') {
    if (!languageChosen) setTimeout(() => { if (current() === name) showLanguagePrompt(); }, 350);
    else if (!state.testNoticeSeen) setTimeout(showTestNotice, 650);
    else if (!state.tutorialSeen && name !== 'world') setTimeout(() => { if (current() === name) ctx.tour(); }, 900);
    if (name === 'dashboard') {
      setTimeout(() => {
        if (current() === 'dashboard' && languageChosen && state.testNoticeSeen && state.tutorialSeen
          && !document.querySelector('.preview-overlay, .language-setup-overlay, .celebration-overlay, .tour-overlay, .tutorial-overlay')) suggestInstall(language);
      }, 1200);
      setTimeout(showAccountReminder, 3800);
    }
  }
}

document.addEventListener('click', e => {
  if (e.target.closest('[data-open-language]')) { closeMobileMenu(); showLanguagePrompt(true); return; }
  const musicTrack = e.target.closest('[data-music-track]');
  if (musicTrack) {
    const settings = musicTrack.closest('.music-settings'), buttons = [...settings.querySelectorAll('[data-music-track]')], hint = settings.querySelector('.music-hint');
    buttons.forEach(button => { button.disabled = true; }); hint.textContent = `Downloading ${MUSIC_TRACKS.find(track => track.id === musicTrack.dataset.musicTrack)?.name || 'soundtrack'}…`;
    audio.selectMusicTrack(musicTrack.dataset.musicTrack).then(ok => {
      buttons.forEach(button => {
        button.disabled = false;
        const selected = button.dataset.musicTrack === audio.musicTrackId;
        button.setAttribute('aria-pressed', String(selected));
        button.querySelector('.lucide')?.remove();
        if (selected && ok) button.insertAdjacentHTML('beforeend', icon('check',15));
        const track = MUSIC_TRACKS.find(item => item.id === button.dataset.musicTrack);
        button.querySelector('.music-track-copy small').textContent = audio.loadedMusicTracks.has(track.id) ? 'Ready to play' : 'Tap to download';
      });
      settings.classList.toggle('music-on', ok);
      settings.querySelector('#music-toggle').checked = ok;
      hint.textContent = ok ? `${MUSIC_TRACKS.find(track => track.id === audio.musicTrackId).name} selected. Music pauses during lessons.` : `Couldn’t load the file. Check assets/audio/${MUSIC_TRACKS.find(track => track.id === audio.musicTrackId).file}.`;
    });
    return;
  }
  const toggle = e.target.closest('#nav-toggle');
  if (toggle) {
    const menu = $('#mobile-menu'), opening = menu?.hidden;
    if (!menu) return;
    if (opening) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-open'));
      document.body.classList.add('menu-open');
      toggle.classList.add('is-open'); toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close navigation menu');
      setTimeout(() => menu.querySelector('a')?.focus(), 90);
      audio.play('click');
    } else closeMobileMenu();
    return;
  }
  if (e.target.closest('[data-menu-close]')) { closeMobileMenu(true); return; }
  const mobileItem = e.target.closest('.mobile-menu-item,.quick-link');
  if (mobileItem) {
    const sameRoute = mobileItem.getAttribute('href') === (location.hash || '#/dashboard');
    closeMobileMenu();
    if (sameRoute) route();
    audio.play('click');
    return;
  }

  if (e.target.closest('#theme-toggle,#theme-toggle-menu')) { darkTheme = !darkTheme; applyTheme(); audio.play('click'); return; }
  if (e.target.closest('#mute')) { audio.setMuted(!audio.muted); renderHud(); return; }
  const tab = e.target.closest('a.tab'); // tapping the tab you are already on resets that page (e.g. leave a quiz)
  if (tab && tab.getAttribute('href') === (location.hash || '#/dashboard') && !document.querySelector('.tour')) route();
  if (e.target.closest('.tab,.btn,.icon') && !e.target.closest('[data-silent]')) audio.play('click');
});
document.addEventListener('change', e => {
  if (e.target.matches('#music-toggle')) {
    const enabled = e.target.checked, settings = e.target.closest('.music-settings'), hint = settings?.querySelector('.music-hint');
    settings?.classList.toggle('music-on', enabled);
    if (enabled) {
      if (hint) hint.textContent = 'Loading your selected soundtrack…';
      audio.setMusicEnabled(true).then(ok => {
        if (!ok) { e.target.checked = false; settings?.classList.remove('music-on'); }
        if (hint) hint.textContent = ok ? 'Music pauses during lessons.' : `Couldn’t load ${MUSIC_TRACKS.find(track => track.id === audio.musicTrackId)?.file}. Check assets/audio/.`;
      });
    } else { audio.setMusicEnabled(false); if (hint) hint.textContent = 'Music pauses during lessons.'; }
  }
});
document.addEventListener('input', e => { if (e.target.matches('#music-volume')) audio.setMusicVolume(e.target.value); });
document.addEventListener('pointerdown', () => audio.resumeMusic(), { passive: true });
document.addEventListener('keydown', e => {
  const menu = $('#mobile-menu');
  if (!menu || menu.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); closeMobileMenu(true); return; }
  if (e.key === 'Tab') {
    const items = [...menu.querySelectorAll('a[href],button:not([disabled])')];
    if (!items.length) return;
    const first = items[0], last = items.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
let pageTransition = null;
let lastPage = current();
window.addEventListener('hashchange', () => {
  const nextPage = current();
  if (nextPage === lastPage) { route(); return; }
  const order = ['dashboard', 'learn', 'lessons', 'practice', 'world', 'leaderboard', 'profile'];
  const direction = order.indexOf(nextPage) < order.indexOf(lastPage) ? 'back' : 'forward';
  lastPage = nextPage;
  document.documentElement.dataset.pageDirection = direction;
  pageTransition?.skipTransition?.();
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    route();
    const view = document.querySelector('#view');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && view) {
      view.getAnimations().forEach(animation => animation.cancel());
      view.animate([{ transform: `translateX(${direction === 'back' ? '-12px' : '12px'}) scale(.995)`, opacity: .72 },
        { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.22,.75,.25,1)' });
    }
    return;
  }
  pageTransition = document.startViewTransition(() => { route(); });
  pageTransition.finished.catch(() => {}).finally(() => { pageTransition = null; });
});

// daily streak check-in
function checkIn() {
  const t = day(0); if (state.lastDay === t) return;
  state.streak = state.lastDay === day(-1) ? state.streak + 1 : 1; state.lastDay = t;
  streakCelebration = true;
  setTimeout(() => {
    update(s => { s.xp += 10; }); toast(`Day ${state.streak} streak. +10 XP`, 'good'); audio.play('streak');
    celebrate({ type: 'streak', kicker: state.streak > 1 ? 'STREAK KEPT ALIVE' : 'YOUR FIRST DAY', title: state.streak > 1 ? `${state.streak} days in a row!` : 'Your streak starts now!', body: state.streak > 1 ? 'You came back and kept your momentum going. Come back tomorrow to grow it again.' : 'You showed up today. Come back tomorrow and make it a streak.', reward: `+10 XP` });
  }, 600);
}

const boot = $('#boot-screen'), bootBar = $('#boot-progress'), bootTrack = $('.boot-track'), bootCount = $('#boot-count'), bootPercent = $('#boot-percent'), bootMessage = $('#boot-message');
await audio.preload((done, total) => {
  const pct = Math.round(done / total * 100);
  bootBar.style.width = `${pct}%`; bootTrack.setAttribute('aria-valuenow', pct); bootPercent.textContent = `${pct}%`;
  bootCount.textContent = `Sound ${done} of ${total}`;
  if (done === total) bootMessage.textContent = audio.failed.size ? 'A few sounds will use the built-in tones.' : 'Your sound library is ready!';
});
checkIn();
route();
setTimeout(connectFirebase, 900);
setInterval(() => { if (!document.body.classList.contains('in-session') && heartsNow(state) < 5) renderHud(); }, 60000);
setTimeout(() => { boot.classList.add('boot-exit'); setTimeout(() => boot.remove(), 700); }, 260);
