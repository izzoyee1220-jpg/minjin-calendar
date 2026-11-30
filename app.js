import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, setDoc, updateDoc, deleteDoc,
  collection, onSnapshot, writeBatch, runTransaction, getDocs, query, limit
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js';
import { initializeAppCheck, ReCaptchaV3Provider } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import { firebaseConfig } from './firebase-config.js';
import { SEED } from './seed.js';
import { MUSICALS, MUSICALS_UPDATED } from './musicals.js';

/* 폰에 예전 화면(index.html)이 남아 있으면 새로 받아오기 */
const APP_V = 37;
if (!document.getElementById('v-tickets')) {
  const k = 'mj-reload-' + APP_V;
  try { if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); location.replace(location.pathname.replace(/[^/]*$/, '') + 'index.html?v=' + APP_V + '&r=' + Date.now() + location.hash); } } catch (e) {}
}

/* ================= helpers ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const S = v => String(v ?? '');
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const okColor = c => /^#[0-9A-Fa-f]{6}$/.test(c) ? c : '#0A6CDB';
const okImg = s => typeof s === 'string' && (/^[\w.-]+\.(jpg|jpeg|png|webp)$/.test(s) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s));
const WD = '일월화수목금토';
const TYPES = [
  {k: 'show', name: '공연', c: '#FF9500'}, {k: 'concert', name: '콘서트', c: '#5856D6'}, {k: 'fan', name: '팬미팅', c: '#FF2D55'},
  {k: 'media', name: '방송·인터뷰', c: '#30B0C7'}, {k: 'ticket', name: '티켓팅', c: '#0A6CDB'}, {k: 'etc', name: '기타', c: '#8E8E93'}
];
const PALETTE = ['#FF2D55', '#0A6CDB', '#34C759', '#FF9500', '#30B0C7', '#FF3B30', '#1C1C1E', '#A2845E'];
const EMOJIS = ['🐰', '🐻', '🐱', '🐶', '🦊', '🐼', '🐥', '🐧', '🐸', '🐹', '🦄', '🐳', '🌷', '🌻', '🍓', '🍒', '🍀', '⭐', '🌙', '☁️', '🎀', '💙', '💗', '💚', '🧸', '🎭', '🎬', '🎧'];
const typeOf = k => TYPES.find(t => t.k === k) || TYPES[5];
const CCOLORS = ['#7B4FD0', '#EC6A9C', '#FF3B30', '#FF9500', '#F2C200', '#34C759', '#30B0C7', '#0A6CDB', '#5856D6', '#A2845E', '#1C1C1E', '#8E8E93'];
// 일정 종류는 사용자가 직접 정해요 (cat 이름 + color). 예전 일정은 옛 종류 이름/색으로 보여요.
const catOf = e => S(e.cat).trim() || typeOf(e.type).name;
const userCats = () => { const m = new Map(); for (const e of [...events].sort((a, b) => (a.at || 0) - (b.at || 0))) m.set(catOf(e), /^#[0-9A-Fa-f]{6}$/.test(e.color) ? e.color : (e.show && showOf(e.show) ? showOf(e.show).color : typeOf(e.type).c)); return m; };
const PHOTO = {1: 6, 2: 7, 3: 1, 4: 5, 5: 11, 6: 9, 7: 3, 8: 8, 9: 10, 10: 4, 11: 2, 12: 9};
const POS = {1: '50% 18%', 2: '50% 20%', 3: '50% 24%', 4: '50% 12%', 5: '50% 38%', 6: '50% 24%', 7: '56% 45%', 8: '30% 45%', 9: '56% 40%', 10: '50% 14%', 11: '50% 4%', 12: '50% 24%'};
const EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HOL = {'2026-12-25': '성탄절', '2027-01-01': '신정', '2027-02-06': '설날 연휴', '2027-02-07': '설날', '2027-02-08': '설날 연휴', '2027-02-09': '대체공휴일',
  '2027-03-01': '삼일절', '2027-05-01': '노동절', '2027-05-03': '대체공휴일', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날', '2027-06-06': '현충일',
  '2027-07-17': '제헌절', '2027-07-19': '대체공휴일', '2027-08-15': '광복절', '2027-08-16': '대체공휴일', '2027-09-14': '추석 연휴', '2027-09-15': '추석',
  '2027-09-16': '추석 연휴', '2027-10-03': '개천절', '2027-10-04': '대체공휴일', '2027-10-09': '한글날', '2027-10-11': '대체공휴일', '2027-12-25': '성탄절', '2027-12-27': '대체공휴일'};
const md = k => { const d = new Date(k + 'T00:00'); return `${d.getMonth() + 1}.${d.getDate()}`; };
const wdOf = k => WD[new Date(k + 'T00:00').getDay()];
const newId = p => (p || 'e') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const store = {get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }};

/* ================= state ================= */
const now = new Date(), today = ymd(now);
let view = new Date(now.getFullYear(), now.getMonth(), 1), aview = new Date(view), smonth = new Date(view);
let selected = today;
let me = null, profile = null;
let allActors = [], rdy = {ev: false, pr: false, ac: false}, sharedEv = [], events = [], photos = [], favs = [], shows = [], perfs = [], friendDocs = [], prefs = {friends: {}, showActor: true, showFriends: true, favIds: null};
let friendEvents = {}, friendSubs = {}, people = {};
let hiddenCats = new Set();
let showPast = false, curFav = store.get('mj-fav', ''), curPerson = '';
let form = null, sform = null, fvform = null, lastDeleted = null, toastTimer = 0;
let lbList = [], lbIdx = 0, delArm = false, emojiOpen = '';
let unsubs = [], aiNotes = {};

/* ================= firebase ================= */
const configured = !String(firebaseConfig.apiKey || '').includes('여기에');
let app, auth, db;
if (configured) {
  app = initializeApp(firebaseConfig);
  if (firebaseConfig.recaptchaSiteKey) { try { initializeAppCheck(app, {provider: new ReCaptchaV3Provider(firebaseConfig.recaptchaSiteKey), isTokenAutoRefreshEnabled: true}); } catch (e) {} }
  auth = getAuth(app);
  try { db = initializeFirestore(app, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})}); }
  catch (e) { db = initializeFirestore(app, {}); }
}
const P = {
  user: uid => doc(db, 'users', uid),
  events: uid => collection(db, 'users', uid, 'events'),
  photos: uid => collection(db, 'users', uid, 'photos'),
  prefs: uid => doc(db, 'users', uid, 'prefs', 'main'),
  friends: uid => collection(db, 'users', uid, 'friends'),
  friend: (uid, o) => doc(db, 'users', uid, 'friends', o),
  handle: h => doc(db, 'handles', h)
};

/* ================= auth UI ================= */
let signUp = false;
function setMode(up) {
  signUp = up;
  $('modeIn').setAttribute('aria-pressed', !up); $('modeUp').setAttribute('aria-pressed', up);
  $('nickW').hidden = !up; $('aGo').textContent = up ? '가입하기' : '로그인';
  $('aPw').autocomplete = up ? 'new-password' : 'current-password';
  $('aErr').textContent = '';
}
const AUTH_ERR = {
  'auth/invalid-email': '이메일 형식이 맞지 않아요.', 'auth/missing-password': '비밀번호를 입력해 주세요.',
  'auth/weak-password': '비밀번호는 6자 이상이어야 해요.', 'auth/email-already-in-use': '이미 가입된 이메일이에요. 로그인해 주세요.',
  'auth/invalid-credential': '이메일이나 비밀번호가 맞지 않아요.', 'auth/wrong-password': '비밀번호가 맞지 않아요.',
  'auth/user-not-found': '가입되지 않은 이메일이에요.', 'auth/too-many-requests': '시도가 너무 많아요. 잠시 후 다시 해 주세요.',
  'auth/network-request-failed': '인터넷 연결을 확인해 주세요.', 'auth/popup-closed-by-user': '로그인 창이 닫혔어요.',
  'auth/unauthorized-domain': '이 주소가 Firebase에 등록되지 않았어요 (README 4단계).', 'auth/operation-not-allowed': 'Firebase에서 이 로그인 방식을 켜 주세요 (README 2단계).'
};
const authMsg = e => AUTH_ERR[e?.code] || '로그인하지 못했어요. 잠시 후 다시 해 주세요.';
$('modeIn').addEventListener('click', () => setMode(false));
$('modeUp').addEventListener('click', () => setMode(true));
$('authForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!configured) return;
  const email = $('aEmail').value.trim(), pw = $('aPw').value;
  $('aGo').disabled = true; $('aErr').textContent = '';
  try {
    if (signUp) {
      const nick = $('aNick').value.trim();
      if (!nick) { $('aErr').textContent = '닉네임을 입력해 주세요.'; return; }
      store.set('mj-pending-nick', nick);
      await createUserWithEmailAndPassword(auth, email, pw);
    } else await signInWithEmailAndPassword(auth, email, pw);
  } catch (err) { $('aErr').textContent = authMsg(err); }
  finally { $('aGo').disabled = false; }
});
$('aReset').addEventListener('click', async () => {
  const email = $('aEmail').value.trim();
  if (!email) { $('aErr').textContent = '이메일을 먼저 입력해 주세요.'; return; }
  try { await sendPasswordResetEmail(auth, email); $('aErr').textContent = '비밀번호 재설정 메일을 보냈어요.'; } catch (err) { $('aErr').textContent = authMsg(err); }
});
$('aGoogle').addEventListener('click', async () => {
  if (!configured) return;
  const provider = new GoogleAuthProvider();
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  try {
    if (standalone) await signInWithRedirect(auth, provider);
    else await signInWithPopup(auth, provider);
  } catch (err) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') { try { await signInWithRedirect(auth, provider); } catch (e2) { $('aErr').textContent = authMsg(e2); } }
    else $('aErr').textContent = authMsg(err);
  }
});

if (!configured) {
  $('authView').hidden = false; $('setupMsg').hidden = false;
  for (const b of ['aGo', 'aGoogle', 'aReset']) $(b).disabled = true;
} else {
  getRedirectResult(auth).catch(err => { $('aErr').textContent = authMsg(err); });
  onAuthStateChanged(auth, async user => {
    stopAll();
    if (!user) { me = null; $('appView').hidden = true; $('authView').hidden = false; setMode(false); return; }
    me = user; $('authView').hidden = true; $('appView').hidden = false;
    $('status').textContent = '불러오는 중…';
    await ensureSeed();
    startListeners();
  });
}

/* ================= data listeners ================= */
function stopAll() {
  for (const u of unsubs) { try { u(); } catch (e) {} }
  unsubs = [];
  for (const f of Object.keys(friendSubs)) { try { friendSubs[f](); } catch (e) {} }
  rdy = {ev: false, pr: false, ac: false}; prefs.favIds = null; favs = []; friendSubs = {}; friendEvents = {}; events = []; photos = []; friendDocs = []; profile = null; people = {};
}
async function ensureSeed() {
  try {
    const snap = await getDocs(query(collection(db, 'catalog_actors'), limit(1)));
    if (!snap.empty) return;
    const b = writeBatch(db);
    for (const a of SEED.actors) b.set(doc(db, 'catalog_actors', a.id), {name: a.name, order: a.order});
    for (const s of SEED.shows) { const {id, ...rest} = s; b.set(doc(db, 'catalog_shows', id), rest); }
    for (const [id, p] of Object.entries(SEED.perfs)) b.set(doc(db, 'catalog_perfs', id), p);
    await b.commit();
  } catch (e) { /* 다른 사용자가 이미 넣었거나 오프라인이면 건너뛰어요 */ }
}
function startListeners() {
  const uid = me.uid;
  unsubs.push(onSnapshot(P.user(uid), {includeMetadataChanges: true}, snap => {
    profile = snap.exists() ? {nickname: S(snap.data().nickname), handle: S(snap.data().handle)} : null;
    renderMe();
    if (!profile && !snap.metadata.fromCache) openProfile(true);
    if (profile && $('psheet').classList.contains('open') && $('pcancel').hidden) $('psheet').classList.remove('open');
  }, () => {}));
  unsubs.push(onSnapshot(P.events(uid), {includeMetadataChanges: true}, snap => {
    events = snap.docs.map(d => { const v = d.data(); return {id: d.id, date: S(v.date), end: isDate(S(v.end)) && S(v.end) > S(v.date) ? S(v.end) : '', time: S(v.time), title: S(v.title), type: S(v.type) || 'etc', cat: S(v.cat).slice(0, 20), color: /^#[0-9A-Fa-f]{6}$/.test(S(v.color)) ? S(v.color) : '', at: Number(v.at) || 0, place: S(v.place), memo: S(v.memo), fav: S(v.fav), show: S(v.show), price: Math.max(0, Math.min(1e7, Number(v.price) || 0)), rating: Math.max(0, Math.min(5, Math.round(Number(v.rating) || 0)))}; }).filter(e => isDate(e.date));
    if (!snap.metadata?.fromCache) rdy.ev = true; syncFavs();
    $('status').textContent = snap.metadata.hasPendingWrites ? '저장 중…' : snap.metadata.fromCache ? '오프라인 · 연결되면 저장돼요' : '저장됨';
    render();
  }, () => { $('status').textContent = '불러오지 못했어요'; }));
  unsubs.push(onSnapshot(P.photos(uid), snap => {
    photos = snap.docs.map(d => { const v = d.data(); return {id: d.id, date: S(v.date), src: S(v.src), poster: !!v.poster, createdAt: Number(v.createdAt) || 0}; }).filter(p => isDate(p.date) && okImg(p.src));
    renderMonth(); renderDay(); renderTickets();
  }, () => {}));
  unsubs.push(onSnapshot(collection(db, 'users', uid, 'prefs'), {includeMetadataChanges: true}, snap => {
    const notes = {};
    for (const d of snap.docs) if (d.id !== 'main') notes[d.id] = d.data();
    aiNotes = notes; migrateWk();
    const md0 = snap.docs.find(d => d.id === 'main');
    const v = md0 ? md0.data() : {};
    const fr = v.friends && typeof v.friends === 'object' ? v.friends : {};
    const o = {}; for (const k of Object.keys(fr)) o[k] = {emoji: S(fr[k]?.emoji).slice(0, 8) || '🙂', on: fr[k]?.on !== false};
    prefs = {friends: o, showActor: v.showActor !== false, showFriends: v.showFriends !== false, favIds: Array.isArray(v.favIds) ? v.favIds.map(S).filter(Boolean) : null};
    if (!snap.metadata?.fromCache) rdy.pr = true; syncFavs();
    render();
  }, () => {}));
  unsubs.push(onSnapshot(P.friends(uid), snap => {
    friendDocs = snap.docs.map(d => ({id: d.id, status: S(d.data().status)})).filter(f => ['incoming', 'outgoing', 'accepted'].includes(f.status));
    loadPeople(friendDocs.map(f => f.id)); syncFriendSubs(); render();
  }, () => {}));
  unsubs.push(onSnapshot(collection(db, 'catalog_actors'), snap => {
    allActors = snap.docs.map(d => ({id: d.id, name: S(d.data().name), order: Number(d.data().order) || 0})).filter(f => f.name).sort((a, b) => a.order - b.order);
    rdy.ac = true; syncFavs();
    render();
  }, () => {}));
  unsubs.push(onSnapshot(collection(db, 'catalog_shows'), snap => {
    shows = snap.docs.map(d => { const v = d.data(); return {id: d.id, actor: S(v.actor), title: S(v.title), role: S(v.role), place: S(v.place), start: S(v.start), end: S(v.end), color: okColor(S(v.color)), posters: Array.isArray(v.posters) ? v.posters.map(S).filter(okImg) : [], hidden: !!v.hidden}; }).filter(s => s.title && isDate(s.start) && isDate(s.end) && !s.hidden);
    render();
  }, () => {}));
  unsubs.push(onSnapshot(collection(db, 'catalog_perfs'), snap => {
    sharedEv = snap.docs.filter(d => d.data().kind === 'event').map(d => { const v = d.data(); return {id: d.id, actor: S(v.actor), date: S(v.date), end: S(v.end), time: S(v.time), show: S(v.show).slice(0, 30), title: S(v.title).slice(0, 40), detail: S(v.detail).slice(0, 160), url: S(v.url)}; }).filter(x => isDate(x.date) && x.title);
    perfs = snap.docs.filter(d => !d.data().kind).map(d => { const v = d.data(); return {id: d.id, actor: S(v.actor), show: S(v.show), date: S(v.date), time: S(v.time), note: S(v.note),
      cast: Array.isArray(v.cast) ? v.cast.map(c => ({role: S(c?.role).slice(0, 20), name: S(c?.name).slice(0, 20)})).filter(c => c.name) : []}; }).filter(p => isDate(p.date));
    render();
  }, () => {}));
}

/* ================= profile ================= */
function renderMe() {
  $('mechip').textContent = '👤 ' + (profile?.nickname || '내 프로필');
  renderFriends();
}
function openProfile(first) {
  if ($('psheet').classList.contains('open')) return;
  const base = (me?.email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
  $('ptitle').textContent = first ? '처음 오셨네요! 프로필을 만들어 주세요' : '내 프로필';
  $('p-nick').value = profile?.nickname || store.get('mj-pending-nick', '') || me?.displayName || '';
  $('p-handle').value = profile?.handle || (base.length >= 3 ? base : base + 'fan');
  $('pcancel').hidden = !!first; $('perr').textContent = '';
  $('psheet').classList.add('open');
}
$('mechip').addEventListener('click', () => openProfile(false));
$('pcancel').addEventListener('click', () => $('psheet').classList.remove('open'));
$('plogout').addEventListener('click', async () => { $('psheet').classList.remove('open'); await signOut(auth); });
$('pform').addEventListener('submit', async e => {
  e.preventDefault();
  const nickname = $('p-nick').value.trim(), handle = $('p-handle').value.trim().toLowerCase();
  if (!nickname) { $('perr').textContent = '닉네임을 입력해 주세요.'; return; }
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) { $('perr').textContent = '아이디는 영문 소문자, 숫자, _ 로 3~20자예요.'; return; }
  const uid = me.uid, old = profile?.handle || '';
  try {
    await runTransaction(db, async tx => {
      const h = await tx.get(P.handle(handle));
      if (h.exists() && h.data().uid !== uid) throw {code: 'taken'};
      if (old && old !== handle) tx.delete(P.handle(old));
      if (!h.exists()) tx.set(P.handle(handle), {uid});
      tx.set(P.user(uid), {nickname, handle});
    });
    $('psheet').classList.remove('open'); toast('프로필을 저장했어요', false);
  } catch (err) { $('perr').textContent = err?.code === 'taken' ? '이미 누가 쓰고 있는 아이디예요.' : '저장하지 못했어요. 인터넷 연결을 확인해 주세요.'; }
});

/* ================= lookups ================= */
const showOf = id => shows.find(s => s.id === id);
const favOf = id => favs.find(f => f.id === id);
const actorOf = id => allActors.find(a => a.id === id);
const actorByName = n => allActors.find(a => a.name === n);
// 계정마다 애정배우가 따로예요 (prefs/main.favIds). 배우 정보 자체는 모두 같이 써요.
function syncFavs() {
  if (prefs.favIds == null && rdy.ev && rdy.pr && rdy.ac && me) {
    prefs.favIds = [...new Set(events.map(e => e.fav).filter(id => allActors.some(a => a.id === id)))];
    savePrefs();
  }
  const ids = prefs.favIds || [];
  favs = allActors.filter(a => ids.includes(a.id));
}
async function addFavId(id) { prefs.favIds = [...new Set([...(prefs.favIds || []), id])]; syncFavs(); await savePrefs(); }
async function removeFavId(id) { prefs.favIds = (prefs.favIds || []).filter(x => x !== id); syncFavs(); await savePrefs(); }
const colorOfE = e => /^#[0-9A-Fa-f]{6}$/.test(e.color) ? e.color : e.show && showOf(e.show) ? showOf(e.show).color : typeOf(e.type).c;
const colorOfP = p => showOf(p.show)?.color || '#0A6CDB';
const byTime = (a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'));
const mineOn = d => events.filter(e => e.date === d && !e.end && !hiddenCats.has(catOf(e))).sort(byTime);
const mineAll = d => events.filter(e => e.date <= d && d <= (e.end || e.date) && !hiddenCats.has(catOf(e))).sort((a, b) => (b.end ? 1 : 0) - (a.end ? 1 : 0) || byTime(a, b));
// key: 애정배우 id, 'p:이름'(아무 배우), '*'(애정배우 전체), ''(전체)
const favByName = n => favs.find(f => f.name === n);
function matchPerf(p, key) {
  if (!key) return true;
  if (key === '*') return favs.some(f => matchPerf(p, f.id));
  if (key.startsWith('p:')) { const n = key.slice(2), f = actorByName(n); return p.cast.some(c => c.name === n) || (!!f && p.actor === f.id); }
  const n = actorOf(key)?.name; return p.actor === key || (!!n && p.cast.some(c => c.name === n));
}
const perfsOn = (d, fav) => perfs.filter(p => p.date === d && matchPerf(p, fav)).sort(byTime);
const VCOLORS = ['#8E6CC8', '#C8742E', '#2E8C7A', '#C84E7A', '#5A7AC8', '#8C8C2E'];
function showsFor(key) {
  if (!key) return shows;
  if (key === '*') return shows.filter(s => favs.some(f => showsFor(f.id).includes(s)));
  const ids = new Set(perfs.filter(p => matchPerf(p, key)).map(p => p.show));
  const owner = key.startsWith('p:') ? actorByName(key.slice(2))?.id : key;
  const out = shows.filter(s => ids.has(s.id) || (owner && s.actor === owner));
  if (key.startsWith('p:')) {
    const n = key.slice(2), have = new Set(out.map(s => s.title.replace(/\s/g, '')));
    MUSICALS.forEach((m, i) => { if (m.cast.split(',').some(x => x.trim() === n) && !have.has(m.title.replace(/\s/g, ''))) out.push({id: 'mu' + i, actor: '', title: m.title, role: '', place: m.place, start: m.start, end: m.end, color: VCOLORS[i % VCOLORS.length], posters: [], virtual: true}); });
  }
  return out;
}
const showsOn = (d, fav) => showsFor(fav).filter(s => s.start <= d && d <= s.end);
const curKey = () => curPerson ? 'p:' + curPerson : curFav;
const photosOn = d => photos.filter(p => p.date === d).sort((a, b) => (b.poster ? 1 : 0) - (a.poster ? 1 : 0) || a.createdAt - b.createdAt);
const perfTitle = p => showOf(p.show)?.title || '공연';
const castText = p => p.cast.map(c => `${c.role} ${c.name}`.trim()).join(' · ');

/* ================= render: calendar ================= */
function renderChips() {
  $('chips').innerHTML = [...userCats()].map(([n, c]) => `<button class="chip" data-k="${esc(n)}" aria-pressed="${!hiddenCats.has(n)}"><span class="dot" style="background:${c}"></span>${esc(n)}</button>`).join('');
}
function gridHTML(y, m, withMine, withActor, fav) {
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  const spans = withMine ? events.filter(e => e.end && !hiddenCats.has(catOf(e))).map(e => ({id: 'm:' + e.id, start: e.date, end: e.end, title: e.title, c: colorOfE(e)}))
    : fav ? wkItems(fav).map(w => ({id: `w:${w.id}`, start: w.date, end: wkEnd(w), title: '✨ ' + w.title, c: wkColor(w, fav)})) : [];
  const weekLanes = [];
  const lanesFor = wi => {
    if (weekLanes[wi]) return weekLanes[wi];
    const a = keyD(new Date(y, m, 1 - first + wi * 7)), b = keyD(new Date(y, m, 7 - first + wi * 7));
    const its = spans.filter(x => x.start <= b && x.end >= a).sort((p, q) => p.start.localeCompare(q.start) || q.end.localeCompare(p.end));
    const ends = [], lane = new Map();
    for (const x of its) { let l = ends.findIndex(e => e < x.start); if (l < 0) { l = ends.length; ends.push(''); } ends[l] = x.end; lane.set(x, l); }
    return (weekLanes[wi] = {its, lane, n: ends.length});
  };
  let html = '';
  for (let i = 0; i < first; i++) html += '<div class="blank"></div>';
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${pad(m + 1)}-${pad(d)}`, wd = (first + d - 1) % 7, h = HOL[key];
    const evs = withMine ? mineOn(key) : [], ps = withActor ? perfsOn(key, fav || '*') : [], runs = withMine ? [] : showsOn(key, fav);
    const fevs = withMine ? friendsOn(key) : [];
    const ph = withMine ? photosOn(key)[0] : null;
    const cls = ['day', wd === 0 && 'sun', wd === 6 && 'sat', h && 'hol', key === today && 'today', key === selected && 'sel', ph && 'hasph'].filter(Boolean).join(' ');
    const label = `${m + 1}월 ${d}일${h ? ' ' + h : ''}${evs.length ? ', 내 일정 ' + evs.length + '개' : ''}${ps.length ? ', 배우 회차 ' + ps.length + '개' : ''}${fevs.length ? ', 친구 일정 ' + fevs.length + '개' : ''}`;
    let inner = `${ph ? `<img class="cbg" src="${esc(ph.src)}" alt="" loading="lazy">` : ''}<span class="n"><span>${d}</span></span>`;
    if (ph && fevs.length) inner += `<span class="phfemo">${[...new Set(fevs.map(f => f.emoji))].slice(0, 3).map(x => `<i>${esc(x)}</i>`).join('')}</span>`;
    const L = lanesFor(Math.floor((first + d - 1) / 7));
    if (L.n) {
      inner += '<span class="bars">';
      for (let l = 0; l < L.n; l++) {
        const x = L.its.find(it => L.lane.get(it) === l && it.start <= key && key <= it.end);
        if (!x) { inner += '<span class="bar gap"></span>'; continue; }
        const st = key === x.start || wd === 0 || d === 1, en = key === x.end || wd === 6 || d === days;
        inner += `<span class="bar${st ? ' s' : ''}${en ? ' e' : ''}" style="--c:${x.c}" data-bar="${esc(x.id)}" role="button" aria-label="${esc(x.title)} 보기">${st ? esc(x.title) : '&nbsp;'}</span>`;
      }
      inner += '</span>';
    }
    for (const s of runs) {
      const st = key === s.start || wd === 0 || d === 1, en = key === s.end || wd === 6 || d === days;
      inner += `<span class="run${st ? ' s' : ''}${en ? ' e' : ''}" style="--c:${s.color}">${st ? esc(s.title) : '&nbsp;'}</span>`;
    }
    if (h) inner += `<span class="h">${h}</span>`;
    const cap = withMine ? 2 : 3;
    inner += ps.slice(0, cap).map(p => `<span class="aev" style="--c:${colorOfP(p)}">${esc(p.time)} ${esc(perfTitle(p))}</span>`).join('');
    inner += evs.slice(0, 2).map(e => `<span class="ev" style="--c:${colorOfE(e)}">${esc(e.title)}</span>`).join('');
    inner += fevs.slice(0, 2).map(f => `<span class="fev">${esc(f.emoji)} ${esc(f.title)}</span>`).join('');
    const more = Math.max(0, evs.length - 2) + Math.max(0, ps.length - cap) + Math.max(0, fevs.length - 2);
    if (more) inner += `<span class="h" style="color:var(--muted)">+${more}</span>`;
    inner += `<span class="dots">${ps.slice(0, 3).map(p => `<span class="dot a" style="--c:${colorOfP(p)}"></span>`).join('')}${evs.slice(0, 3).map(e => `<span class="dot" style="background:${colorOfE(e)}"></span>`).join('')}${[...new Set(fevs.map(f => f.emoji))].slice(0, 2).map(x => `<span class="femo">${esc(x)}</span>`).join('')}</span>`;
    html += `<button class="${cls}" data-d="${key}" aria-label="${esc(label)}">${inner}</button>`;
  }
  const tail = (7 - (first + days) % 7) % 7;
  for (let i = 0; i < tail; i++) html += '<div class="blank"></div>';
  return html;
}
function renderMonth() {
  renderChips();
  const y = view.getFullYear(), m = view.getMonth();
  $('mtitle').innerHTML = `${y}.${pad(m + 1)}<small>${EN[m]}</small>`;
  $('mimg').src = `p${pad(PHOTO[m + 1])}.jpg`; $('mimg').style.objectPosition = POS[m + 1]; $('mimg').alt = `${m + 1}월 사진`;
  $('mtag').textContent = pad(m + 1);
  $('showActor').checked = prefs.showActor; $('showFriends').checked = prefs.showFriends;
  $('grid').innerHTML = gridHTML(y, m, true, prefs.showActor, '');
}
function mineItem(e, showDate) {
  const d = new Date(e.date + 'T00:00'), sh = showOf(e.show);
  const when = e.end ? `${d.getMonth() + 1}.${d.getDate()}<small>~ ${md(e.end)}${e.time ? ' ' + esc(e.time) : ''}</small>`
    : showDate ? `${d.getMonth() + 1}.${d.getDate()}<small>${WD[d.getDay()]}요일${e.time ? ' ' + esc(e.time) : ''}</small>` : (e.time ? esc(e.time) : '종일');
  return `<li class="item"><div class="when">${when}</div><div><div class="t">${esc(e.title)}${isView(e) && e.date <= today ? '<span class="stamp">관람</span>' : ''}</div>` +
    `<div class="meta"><span><span class="dot" style="background:${colorOfE(e)}"></span> ${sh ? esc(sh.title) : esc(catOf(e))}</span>${e.place ? `<span>${esc(e.place)}</span>` : ''}</div>` +
    (e.memo ? `<div class="memo">${esc(e.memo)}</div>` : '') +
    (!showDate && isView(e) && aiNotes['review-' + e.id]?.text ? `<div class="memo rv">📝 ${esc(S(aiNotes['review-' + e.id].text).slice(0, 60))}${S(aiNotes['review-' + e.id].text).length > 60 ? '…' : ''}</div>` : '') +
    `</div><div class="iacts">${!showDate && isView(e) ? `<button class="btn ghost" data-review="${esc(e.id)}">후기</button>` : ''}<button class="btn ghost" data-edit="m:${esc(e.id)}" aria-label="${esc(e.title)} 수정">수정</button></div></li>`;
}
function perfItem(p, ctx) {
  const when = ctx === 'day' ? esc(p.time || '종일') : `${md(p.date)}<small>${wdOf(p.date)}요일${p.time ? ' ' + esc(p.time) : ''}</small>`;
  return `<li class="item actor"><div class="when">${when}</div><div><div class="t">${esc(perfTitle(p))}${ctx === 'mine' && actorOf(p.actor) ? ` · ${esc(actorOf(p.actor).name)}` : ''}</div>` +
    `<div class="meta"><span><span class="dot" style="background:${colorOfP(p)}"></span> ${esc(castText(p) || '캐스팅 미정')}</span></div>` +
    (p.note ? `<div class="memo">${esc(p.note)}</div>` : '') +
    `</div><button class="btn ghost" data-edit="p:${esc(p.id)}" aria-label="회차 수정">수정</button></li>`;
}
function renderDay() {
  $('dtitle').textContent = `${md(selected)} ${wdOf(selected)}요일${HOL[selected] ? ' · ' + HOL[selected] : ''}`;
  const evs = mineAll(selected);
  $('dlist').innerHTML = evs.length ? evs.map(e => mineItem(e, false)).join('') : '<li class="empty">이날은 내 일정이 없어요.</li>';
  const ps = perfsOn(selected, '*');
  $('dactor').innerHTML = ps.length ? `<h4 class="ac">★ 이날 애정배우 회차</h4><ul class="list">${ps.map(p => perfItem(p, 'mine')).join('')}</ul>` : '';
  const fl = friendsOn(selected);
  $('dfriends').innerHTML = fl.length ? `<h4>친구 일정</h4><ul class="list">${fl.map(f => `<li class="item"><div class="when">${f.time ? esc(f.time) : '종일'}</div><div><div class="t">${esc(f.emoji)} ${esc(f.title)}</div><div class="meta"><span>${esc(f.name)}</span>${f.place ? `<span>${esc(f.place)}</span>` : ''}</div></div><span></span></li>`).join('')}</ul>` : '';
  const phs = photosOn(selected);
  $('pgrid').innerHTML = phs.length ? phs.map((p, i) => `<button data-ph="${i}" class="${p.poster ? 'pb' : ''}" aria-label="사진 ${i + 1} 크게 보기"><img src="${esc(p.src)}" alt="" loading="lazy"></button>`).join('')
    : '<p class="pempty">아직 사진이 없어요. 공연 사진, 티켓, 기념품 사진을 남겨 보세요.</p>';
}
function renderUpcoming() {
  const q = $('q').value.trim().toLowerCase();
  let list = events.filter(e => (e.end || e.date) >= today && !hiddenCats.has(catOf(e))).sort(byTime);
  if (q) list = list.filter(e => [e.title, e.place, e.memo, catOf(e)].join(' ').toLowerCase().includes(q));
  $('ulist').innerHTML = list.length ? list.slice(0, 12).map(e => mineItem(e, true)).join('') : `<li class="empty">${q ? '찾는 일정이 없어요.' : '앞으로 잡힌 내 일정이 아직 없어요.'}</li>`;
}

/* ================= render: actor ================= */
function ensureFav() { if (!favOf(curFav)) curFav = favs[0]?.id || ''; }
function renderActor() {
  ensureFav();
  const fv = favOf(curFav), key = curKey(), pm = !!curPerson;
  document.body.classList.toggle('pmode', pm);
  $('ahname').textContent = pm ? `${curPerson} 일정` : fv ? `${fv.name} 일정` : '배우 일정';
  $('favs').innerHTML = favs.map(f => `<button class="fchip" data-fav="${esc(f.id)}" aria-pressed="${!pm && f.id === curFav}">★ ${esc(f.name)}</button>`).join('') +
    (pm ? `<button class="fchip person" data-person="" aria-pressed="true" aria-label="${esc(curPerson)} 보기 끝내기">🔍 ${esc(curPerson)} ✕</button><button class="fchip add" id="favFromPerson">★ 애정배우로 등록</button>`
      : (fv ? '<button class="btn ghost" id="favEdit">이름 수정</button>' : '') + '<button class="fchip add" id="favAdd">+ 애정배우 등록</button>');
  $('showPast').checked = showPast;
  $('addShow').hidden = $('addActor').hidden = pm || !fv;
  const list = (key ? showsFor(key) : []).filter(s => showPast || s.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  $('shows').innerHTML = !key ? '<p class="empty">배우 이름을 검색하거나 애정배우를 등록해 주세요.</p>' : list.map(s => {
    const live = s.start <= today && today <= s.end, past = s.end < today;
    const dd = Math.round((new Date(s.start + 'T00:00') - new Date(today + 'T00:00')) / 864e5);
    const badge = live ? '<span class="badge">공연 중</span>' : past ? '<span class="badge off">종료</span>' : `<span class="badge soon">D-${dd}</span>`;
    const pst = s.posters[0] ? `<img class="pst" src="${esc(s.posters[0])}" alt="">` : `<span class="pst none">${esc(s.title.slice(0, 1))}</span>`;
    const tag = s.virtual ? `<button class="scard" data-gscastv="${esc(s.title)}" style="--c:${s.color}" aria-label="${esc(s.title)} 캐스팅 넣기">` : `<button class="scard" data-show="${esc(s.id)}" style="--c:${s.color}" aria-label="${esc(s.title)} 작품 정보 수정">`;
    return `${tag}${pst}<div class="tx"><h3><span class="sdot"></span>${esc(s.title)}${badge}</h3><div class="d">${md(s.start)} – ${md(s.end)}</div><div class="p">${esc(s.virtual ? `${s.place} · 회차 캐스팅이 아직 없어요 (눌러서 넣기)` : [pm ? roleOf(s, curPerson) : s.role, s.place].filter(Boolean).join(' · '))}</div></div></button>`;
  }).join('') + (!pm && fv ? '<button class="addcard" id="addShow2">+ 작품 추가</button>' : '') + (pm && !list.length ? `<p class="empty">${esc(curPerson)} 배우가 나오는 회차나 작품을 아직 못 찾았어요.</p>` : '');
  try { setBanner(); } catch (e) {}
  if (key) {
    const sl = showsFor(key), sids = new Set(sl.map(s => s.id)), up = perfs.filter(p => matchPerf(p, key) && p.date >= today).length;
    const seen = events.filter(e => isView(e) && e.date <= today && (sids.has(e.show) || (!pm && e.fav === curFav))).length;
    const thisM = perfs.filter(p => matchPerf(p, key) && p.date.startsWith(today.slice(0, 7))).length;
    $('astats').innerHTML = [['🎭', '출연작품', `${sl.length}편`], ['📅', '예정 회차', `${up}회`], ['🎟', '내 관람 횟수', `${seen}회`], ['🗓', '이번 달 회차', `${thisM}회`]].map(([i, k, v]) => `<div><i>${i}</i><span>${k}</span><b>${v}</b></div>`).join('');
  } else $('astats').innerHTML = '';
  if (!key) { $('alist').innerHTML = ''; return; }
  const all = perfs.filter(p => matchPerf(p, key) && (showPast || p.date >= today)).sort(byTime);
  if (!all.length) { $('alist').innerHTML = `<p class="empty">${pm ? '등록된 회차 캐스팅이 없어요. 극 찾기에서 📋 캐스팅으로 넣을 수 있어요.' : '등록된 회차가 없어요. ‘+ 회차’로 캐스팅 스케줄을 넣어 보세요.'}</p>`; return; }
  const groups = {};
  for (const p of all) (groups[p.date.slice(0, 7)] = groups[p.date.slice(0, 7)] || []).push(p);
  $('alist').innerHTML = Object.keys(groups).sort().map(k => {
    const [y, m] = k.split('-').map(Number);
    return `<div class="mgroup"><h4>${EN[m - 1]}<small>${y}년 ${m}월</small></h4><ul class="list">${groups[k].map(p => perfItem(p, 'list')).join('')}</ul></div>`;
  }).join('');
}
/* 배우 검색 */
function roleOf(s, n) {
  const r = new Set(); for (const p of perfs) if (p.show === s.id) for (const c of p.cast) if (c.name === n && c.role) r.add(c.role);
  return r.size ? [...r].join('·') + ' 역' : (actorByName(n)?.id === s.actor ? s.role : '');
}
function allPeople() {
  const cnt = new Map();
  const add = (n, k) => { n = S(n).trim(); if (n && n.length <= 20) cnt.set(n, (cnt.get(n) || 0) + k); };
  for (const p of perfs) for (const c of p.cast) add(c.name, 1);
  for (const m of MUSICALS) for (const n of m.cast.split(',')) add(n, 0);
  for (const f of favs) add(f.name, 0);
  return cnt;
}
function renderPsug() {
  const q = $('pq').value.replace(/\s/g, '');
  if (!q) { $('psug').innerHTML = ''; return; }
  const list = [...allPeople()].filter(([n]) => n.includes(q)).sort((a, b) => (b[0] === q) - (a[0] === q) || b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).slice(0, 12);
  $('psug').innerHTML = list.length ? list.map(([n, k]) => `<button type="button" class="pchip" data-person="${esc(n)}">${favByName(n) ? '★ ' : ''}${esc(n)}${k ? `<small>${k}회</small>` : ''}</button>`).join('')
    : `<span class="psnone">'${esc($('pq').value)}' 배우를 못 찾았어요. 회차 캐스팅에 나온 배우만 찾을 수 있어요.</span>`;
}
$('pq').addEventListener('input', renderPsug);
$('psug').addEventListener('click', e => { const b = e.target.closest('[data-person]'); if (b) pickPerson(b.dataset.person); });
function pickPerson(n) {
  const f = n && favByName(n);
  if (f) { curFav = f.id; store.set('mj-fav', curFav); curPerson = ''; }
  else curPerson = n;
  $('pq').value = ''; $('psug').innerHTML = '';
  renderActor(); renderActorCal();
}
function renderActorCal() {
  const y = aview.getFullYear(), m = aview.getMonth();
  $('atitle').innerHTML = `${y}.${pad(m + 1)}<small>${EN[m]}</small>`;
  $('agrid').innerHTML = gridHTML(y, m, false, true, curKey());
  $('adtitle').textContent = `★ ${md(selected)} ${wdOf(selected)}요일${HOL[selected] ? ' · ' + HOL[selected] : ''}`;
  const k = curKey(), ps = perfsOn(selected, k), runs = showsOn(selected, k), wks = !curPerson && curFav ? wkOn(selected, curFav) : [];
  $('adlist').innerHTML = wks.map(w => wkItem(w, false)).join('') + (ps.length ? ps.map(p => perfItem(p, 'day')).join('')
    : `<li class="empty">${runs.length ? `${runs.map(s => esc(s.title)).join(', ')} 공연 기간이에요. 이날 회차는 아직 없어요.` : '이날은 등록된 일정이 없어요.'}</li>`);
  renderWeek();
}

/* ================= weekly events (직접 입력, 모두가 함께 봐요) ================= */
let migrating = false;
async function migrateWk() {
  if (migrating || !me) return;
  const old = Object.entries(aiNotes).filter(([id, n]) => id.startsWith('wk-') && Array.isArray(n.items)); if (!old.length) return;
  migrating = true;
  try {
    for (const [id, n] of old) {
      const fav = id.slice(3).replace(/-\d{8}$/, '');
      const b = writeBatch(db);
      for (const it of n.items) if (isDate(S(it.date)) && S(it.title)) b.set(doc(db, 'catalog_perfs', newId('ev')), {kind: 'event', actor: fav, date: S(it.date), end: S(it.end), time: S(it.time), show: S(it.show).slice(0, 30), title: S(it.title).slice(0, 40), detail: S(it.detail).slice(0, 160), url: okUrl(it.url), by: me.uid, at: Date.now()});
      b.delete(doc(db, 'users', me.uid, 'prefs', id));
      await b.commit();
    }
  } catch (e) {}
  migrating = false;
}
let wkOff = 0, wkEdit = null;
const keyD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mondayOf = off => { const d = new Date(today + 'T00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + 7 * off); return d; };
const mondayKeyOf = k => { const d = new Date(k + 'T00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return keyD(d); };
const wkDocId = (fav, mon) => `wk-${fav}-${mon.replace(/-/g, '')}`;
const WK_PRESETS = ['스페셜 커튼콜', '관객과의 대화', '증정 이벤트', '싱어롱', '막공', '티켓 오픈', '방송 출연', '팬미팅'];
const wkItems = fav => sharedEv.filter(x => x.actor === fav);
const wkColor = (w, fav) => { const t = S(w.show).replace(/\s/g, ''); const sh = t && shows.find(s => (!fav || s.actor === fav) && s.title.replace(/\s/g, '') === t); return sh ? sh.color : 'var(--kh)'; };
const wkEnd = x => isDate(x.end) && x.end > x.date ? x.end : x.date;
const wkOn = (d, fav) => wkItems(fav).filter(x => x.date <= d && d <= wkEnd(x)).sort((a, b) => S(a.time).localeCompare(S(b.time)));
const okUrl = u => /^https?:\/\/[^\s"'<>]+$/.test(S(u)) ? S(u) : '';
function wkItem(w, showDate) {
  const multi = wkEnd(w) !== w.date;
  const when = multi ? `${md(w.date)}<small>~ ${md(wkEnd(w))}${w.time ? ' ' + esc(w.time) : ''}</small>`
    : showDate ? `${md(w.date)}<small>${wdOf(w.date)}요일${w.time ? ' ' + esc(w.time) : ''}</small>` : esc(w.time || '종일');
  return `<li class="item wki"><div class="when">${when}</div><div><div class="t">✨ ${esc(w.title)}</div>` +
    `<div class="meta">${multi ? `<span class="wkper">기간 ${md(w.date)}(${wdOf(w.date)}) – ${md(wkEnd(w))}(${wdOf(wkEnd(w))})</span>` : ''}${w.show ? `<span><span class="dot" style="background:${wkColor(w, '')}"></span> ${esc(w.show)}</span>` : ''}</div>${w.detail ? `<div class="memo">${esc(w.detail)}</div>` : ''}` +
    `${okUrl(w.url) ? `<a class="wksrc" href="${esc(okUrl(w.url))}" target="_blank" rel="noopener noreferrer">공지 보기 ↗</a>` : ''}</div>` +
    `<div class="iacts"><button class="btn ghost" data-wkedit="${esc(w.id)}" aria-label="${esc(w.title)} 수정">수정</button><button class="btn ghost" data-wkdel="${esc(w.id)}" aria-label="${esc(w.title)} 지우기">지우기</button></div></li>`;
}
function renderWeek() {
  if (!$('wklist')) return;
  const fv = favOf(curFav), mon = mondayOf(wkOff), sun = new Date(mon); sun.setDate(sun.getDate() + 6);
  const a = keyD(mon), b = keyD(sun);
  $('wklabel').textContent = `${wkOff === 0 ? '이번 주 · ' : wkOff === 1 ? '다음 주 · ' : wkOff === -1 ? '지난주 · ' : ''}${md(a)} – ${md(b)}`;
  const items = fv ? wkItems(fv.id).filter(x => x.date <= b && wkEnd(x) >= a).sort((x, y) => (x.date + S(x.time)).localeCompare(y.date + S(y.time))) : [];
  $('wklist').innerHTML = !fv ? '<li class="empty">먼저 애정배우를 골라 주세요.</li>'
    : items.length ? items.map(w => wkItem(w, true)).join('') : '<li class="empty">이 주에 적어 둔 이벤트가 없어요.</li>';
  $('wkadd').disabled = !fv;
}
function openWk(item) {
  const fv = favOf(curFav); if (!fv) return;
  wkEdit = item || null;
  const mon = keyD(mondayOf(wkOff));
  const sh = shows.filter(s => s.actor === fv.id);
  $('wk-show').innerHTML = '<option value="">작품 없음 (방송·팬미팅 등)</option>' + sh.map(s => `<option value="${esc(s.title)}">${esc(s.title)}</option>`).join('');
  $('wkchips').innerHTML = WK_PRESETS.map(t => `<button type="button" class="chip" data-wkp="${esc(t)}">${esc(t)}</button>`).join('');
  $('wk-title').value = item ? S(item.title) : '';
  $('wk-date').value = item ? item.date : (wkOff === 0 && today >= mon ? today : mon);
  $('wk-end').value = item && isDate(item.end) ? item.end : '';
  $('wk-time').value = item ? S(item.time) : '';
  const running = sh.find(s => s.start <= $('wk-date').value && $('wk-date').value <= s.end);
  $('wk-show').value = item ? S(item.show) : (running ? running.title : '');
  if (item && item.show && !sh.some(s => s.title === item.show)) $('wk-show').insertAdjacentHTML('beforeend', `<option value="${esc(item.show)}">${esc(item.show)}</option>`), $('wk-show').value = item.show;
  $('wk-detail').value = item ? S(item.detail) : '';
  $('wk-url').value = item ? S(item.url) : '';
  $('wkerr').textContent = '';
  $('wksave').textContent = item ? '수정 저장' : '저장';
  $('wkform').hidden = false; $('wkadd').setAttribute('aria-expanded', 'true'); $('wkadd').hidden = true;
  $('wk-title').focus();
}
function closeWk() { wkEdit = null; $('wkform').hidden = true; $('wkadd').hidden = false; $('wkadd').setAttribute('aria-expanded', 'false'); }
$('wkadd').addEventListener('click', () => openWk(null));
$('wkcancel').addEventListener('click', closeWk);
$('wkchips').addEventListener('click', e => { const b = e.target.closest('[data-wkp]'); if (b) { $('wk-title').value = b.dataset.wkp; $('wk-title').focus(); } });
$('wkform').addEventListener('submit', async e => {
  e.preventDefault();
  const fv = favOf(curFav); if (!fv) return;
  const it = {date: $('wk-date').value, end: $('wk-end').value, time: $('wk-time').value, show: $('wk-show').value.slice(0, 30), title: $('wk-title').value.trim().slice(0, 40), detail: $('wk-detail').value.trim().slice(0, 160), url: okUrl($('wk-url').value.trim())};
  if (!it.title) { $('wkerr').textContent = '이벤트 이름을 적어 주세요.'; return; }
  if (!isDate(it.date)) { $('wkerr').textContent = '시작 날짜를 골라 주세요.'; return; }
  if (!isDate(it.end) || it.end === it.date) it.end = '';
  else if (it.end < it.date) { $('wkerr').textContent = '끝나는 날짜가 시작 날짜보다 빨라요.'; return; }
  else if ((new Date(it.end) - new Date(it.date)) / 864e5 > 120) { $('wkerr').textContent = '기간은 120일까지만 넣을 수 있어요.'; return; }
  if ($('wk-url').value.trim() && !it.url) { $('wkerr').textContent = '링크는 https:// 로 시작하는 주소만 넣을 수 있어요.'; return; }
  const id = wkEdit?.id || newId('ev');
  $('wksave').disabled = true;
  try {
    await setDoc(doc(db, 'catalog_perfs', id), {kind: 'event', actor: fv.id, ...it, by: me.uid, at: Date.now()});
    const d = new Date(it.date + 'T00:00');
    wkOff = Math.round((new Date(mondayKeyOf(it.date) + 'T00:00') - mondayOf(0)) / 6048e5);
    aview = new Date(d.getFullYear(), d.getMonth(), 1); selected = it.date;
    toast(wkEdit ? '수정했어요' : '이벤트를 넣었어요', false);
    closeWk(); renderActorCal();
  } catch (err) { $('wkerr').textContent = '저장하지 못했어요. 인터넷 연결을 확인해 주세요.'; }
  $('wksave').disabled = false;
});
$('wkprev').addEventListener('click', () => { wkOff--; renderWeek(); });
$('wknext').addEventListener('click', () => { wkOff++; renderWeek(); });
$('wklist').addEventListener('click', wkClick);
$('adlist').addEventListener('click', wkClick);
async function wkClick(e) {
  const b = e.target.closest('[data-wkdel],[data-wkedit]'); if (!b) return;
  const w = sharedEv.find(x => x.id === (b.dataset.wkdel || b.dataset.wkedit)); if (!w) return;
  if (b.dataset.wkedit) { openWk(w); $('wkform').scrollIntoView({block: 'center', behavior: 'smooth'}); return; }
  try { await deleteDoc(doc(db, 'catalog_perfs', w.id)); toast('지웠어요', false); } catch (err) { toast('지우지 못했어요', false); }
}

/* ================= friends ================= */
const accepted = () => friendDocs.filter(f => f.status === 'accepted').map(f => f.id);
const nameOf = id => people[id]?.nickname || '친구';
const prefOf = id => prefs.friends[id] || {emoji: EMOJIS[Math.abs([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)) % 12], on: true};
async function loadPeople(ids) {
  const need = [...new Set(ids)].filter(i => !(i in people));
  if (!need.length) return;
  for (const i of need) people[i] = {nickname: '', handle: ''};
  await Promise.all(need.map(async i => {
    try { const s = await getDoc(P.user(i)); if (s.exists()) people[i] = {nickname: S(s.data().nickname), handle: S(s.data().handle)}; } catch (e) {}
  }));
  renderFriends(); renderMonth(); renderDay();
}
function friendsOn(d) {
  if (!prefs.showFriends) return [];
  const out = [];
  for (const f of accepted()) {
    const p = prefOf(f); if (!p.on) continue;
    for (const e of (friendEvents[f] || [])) if (e.date === d) out.push({...e, emoji: p.emoji, name: nameOf(f)});
  }
  return out.sort(byTime);
}
function syncFriendSubs() {
  const want = new Set(accepted());
  for (const f of Object.keys(friendSubs)) if (!want.has(f)) { try { friendSubs[f](); } catch (e) {} delete friendSubs[f]; delete friendEvents[f]; }
  for (const f of want) if (!friendSubs[f]) {
    friendSubs[f] = onSnapshot(P.events(f), snap => {
      friendEvents[f] = snap.docs.map(d => { const v = d.data(); return {id: d.id, date: S(v.date), time: S(v.time), title: S(v.title), place: S(v.place)}; }).filter(e => isDate(e.date) && e.title);
      renderMonth(); renderDay(); renderFriends();
    }, () => {});
  }
}
async function savePrefs() {
  try { await setDoc(P.prefs(me.uid), {friends: prefs.friends, showActor: prefs.showActor, showFriends: prefs.showFriends, ...(prefs.favIds ? {favIds: prefs.favIds} : {})}); }
  catch (e) { toast('설정을 저장하지 못했어요', false); }
}
function frow(id, actions, icon) {
  return `<li class="item frow"><div class="when"><span class="femo-big">${icon}</span></div><div><div class="t">${esc(nameOf(id))}</div>${people[id]?.handle ? `<div class="meta"><span class="handle">@${esc(people[id].handle)}</span></div>` : ''}</div><div class="fact">${actions}</div></li>`;
}
function renderFriends() {
  if (!me) return;
  const fr = accepted();
  $('showFriendsW').hidden = !fr.length;
  $('fme').innerHTML = `<h3>내 계정</h3><div class="mebox"><span class="femo-big">👤</span><div><div class="t">${esc(profile?.nickname || '닉네임 없음')}</div><div class="meta">${profile?.handle ? `내 아이디 <span class="handle">@${esc(profile.handle)}</span> · 친구에게 알려 주세요` : '프로필을 만들어 주세요'}</div></div></div><div class="aiacts"><button class="btn" id="editProf">프로필 수정</button></div>`;
  const inc = friendDocs.filter(f => f.status === 'incoming').map(f => f.id);
  $('fin').innerHTML = inc.length ? inc.map(id => frow(id, `<button class="btn pri" data-facc="${esc(id)}">수락</button><button class="btn" data-fdrop="${esc(id)}">거절</button>`, '💌')).join('') : '<li class="empty">받은 요청이 없어요.</li>';
  const out = friendDocs.filter(f => f.status === 'outgoing').map(f => f.id);
  $('fout').innerHTML = out.length ? out.map(id => frow(id, `<span class="meta">수락 기다리는 중</span><button class="btn ghost" data-fdrop="${esc(id)}">취소</button>`, '✉️')).join('') : '<li class="empty">보낸 요청이 없어요.</li>';
  $('flist').innerHTML = fr.length ? fr.map(id => {
    const p = prefOf(id);
    const pick = emojiOpen === id ? `<div class="egrid" role="group" aria-label="이모티콘 고르기">${EMOJIS.map(x => `<button data-femo="${esc(id)}" data-e="${x}" aria-pressed="${x === p.emoji}">${x}</button>`).join('')}</div>` : '';
    return `<li class="item frow"><div class="when"><button class="femo-btn" data-fopen="${esc(id)}" aria-label="${esc(nameOf(id))} 이모티콘 바꾸기">${esc(p.emoji)}</button></div><div><div class="t">${esc(nameOf(id))}</div><div class="meta">달력에 ${esc(p.emoji)} 로 보여요 · 일정 ${(friendEvents[id] || []).length}개</div>${pick}</div><div class="fact"><label class="sw"><input type="checkbox" role="switch" data-fon="${esc(id)}" ${p.on ? 'checked' : ''} aria-label="${esc(nameOf(id))} 일정 보이기"></label><button class="btn ghost" data-fdrop="${esc(id)}" data-confirm="1">끊기</button></div></li>`;
  }).join('') : '<li class="empty">아직 친구가 없어요. 친구 아이디로 요청을 보내 보세요.</li>';
}
$('findForm').addEventListener('submit', async e => {
  e.preventDefault();
  const h = $('findId').value.trim().replace(/^@/, '').toLowerCase();
  $('findErr').textContent = '';
  if (!/^[a-z0-9_]{3,20}$/.test(h)) { $('findErr').textContent = '아이디를 확인해 주세요.'; return; }
  if (!profile) { openProfile(true); return; }
  try {
    const hs = await getDoc(P.handle(h));
    if (!hs.exists()) { $('findErr').textContent = '그 아이디를 가진 사람이 없어요.'; return; }
    const other = S(hs.data().uid);
    if (other === me.uid) { $('findErr').textContent = '내 아이디예요.'; return; }
    const cur = friendDocs.find(f => f.id === other);
    if (cur) { $('findErr').textContent = cur.status === 'accepted' ? '이미 친구예요.' : cur.status === 'incoming' ? '그 친구가 먼저 요청을 보냈어요. 받은 요청에서 수락해 주세요.' : '이미 요청을 보냈어요.'; return; }
    const b = writeBatch(db), at = Date.now();
    b.set(P.friend(me.uid, other), {status: 'outgoing', at});
    b.set(P.friend(other, me.uid), {status: 'incoming', at});
    await b.commit();
    $('findId').value = ''; toast('친구 요청을 보냈어요', false);
  } catch (err) { $('findErr').textContent = '요청을 보내지 못했어요. 이미 요청이 있거나 연결이 끊겼을 수 있어요.'; }
});
$('v-friends').addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (t.id === 'editProf') { openProfile(false); return; }
  try {
    if (d.facc) {
      const b = writeBatch(db);
      b.update(P.friend(me.uid, d.facc), {status: 'accepted'});
      b.update(P.friend(d.facc, me.uid), {status: 'accepted'});
      await b.commit(); toast('친구가 됐어요', false);
    } else if (d.fdrop) {
      if (d.confirm && d.arm !== '1') { t.dataset.arm = '1'; t.textContent = '한 번 더'; return; }
      const b = writeBatch(db);
      b.delete(P.friend(me.uid, d.fdrop)); b.delete(P.friend(d.fdrop, me.uid));
      await b.commit();
    } else if (d.fopen) { emojiOpen = emojiOpen === d.fopen ? '' : d.fopen; renderFriends(); }
    else if (d.femo) { prefs.friends[d.femo] = {...prefOf(d.femo), emoji: d.e}; emojiOpen = ''; render(); await savePrefs(); }
  } catch (err) { toast('처리하지 못했어요. 다시 해 주세요.', false); }
});
$('v-friends').addEventListener('change', async e => {
  const id = e.target.dataset?.fon; if (!id) return;
  prefs.friends[id] = {...prefOf(id), on: e.target.checked}; renderMonth(); renderDay(); await savePrefs();
});

/* ================= report ================= */
let per = 'month', ymMode = 'count', rsort = 'count';
const ymKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const isView = e => !!e.show || ['show', 'concert', 'fan'].includes(e.type);
const won = n => `${Math.round(n || 0).toLocaleString('ko-KR')}원`;
function castOfView(e) {
  if (!e.show) return null;
  let m = perfs.filter(p => p.show === e.show && p.date === e.date);
  if (e.time && m.some(p => p.time === e.time)) m = m.filter(p => p.time === e.time);
  return m.length === 1 ? m[0].cast : null;
}
function viewsFor() {
  const y = smonth.getFullYear();
  return events.filter(e => isView(e) && e.date <= today && (per === 'all' || (per === 'year' ? e.date.startsWith(y + '-') : e.date.startsWith(ymKey(smonth))))).sort(byTime);
}
function analyze(views) {
  const people = new Map(), byShow = new Map();
  let money = 0, rated = 0, rsum = 0, partial = 0, unknown = 0;
  for (const e of views) {
    const sc = e.rating || 3, price = e.price || 0;
    money += price; if (e.rating) { rated++; rsum += e.rating; }
    const sh = showOf(e.show), fv = actorOf(e.fav || sh?.actor);
    let cast = castOfView(e);
    if (!cast || !cast.length) { if (fv) { cast = [{name: fv.name, role: (sh?.role || '').replace(/ 역.*$/, '')}]; partial++; } else { unknown++; cast = []; } }
    for (const c of cast) {
      const t = people.get(c.name) || {name: c.name, count: 0, money: 0, love: 0, roles: new Set(), rs: 0, rn: 0};
      t.count++; t.money += price; t.love += sc; if (c.role) t.roles.add(c.role); if (e.rating) { t.rs += e.rating; t.rn++; }
      people.set(c.name, t);
    }
    const key = sh ? sh.id : 'etc:' + e.title;
    const st = byShow.get(key) || {title: sh ? sh.title : e.title, color: sh ? sh.color : colorOfE(e), count: 0, money: 0, rs: 0, rn: 0};
    st.count++; st.money += price; if (e.rating) { st.rs += e.rating; st.rn++; }
    byShow.set(key, st);
  }
  return {people: [...people.values()].map(p => ({...p, roles: [...p.roles], avg: p.rn ? p.rs / p.rn : 0})), shows: [...byShow.values()], money, avg: rated ? rsum / rated : 0, rated, partial, unknown};
}
function renderStats() {
  const y = smonth.getFullYear(), m = smonth.getMonth();
  for (const b of document.querySelectorAll('[data-per]')) b.setAttribute('aria-pressed', b.dataset.per === per);
  for (const b of document.querySelectorAll('[data-ym]')) b.setAttribute('aria-pressed', b.dataset.ym === ymMode);
  for (const b of document.querySelectorAll('[data-sort]')) b.setAttribute('aria-pressed', b.dataset.sort === rsort);
  $('rnav').hidden = per === 'all';
  $('smonth').textContent = per === 'year' ? `${y}년` : `${y}년 ${m + 1}월`;
  $('ymode').textContent = ymMode === 'money' ? '지출' : '관람 횟수';
  // 월별 그래프 (그 해)
  const months = Array.from({length: 12}, (_, i) => events.filter(e => isView(e) && e.date <= today && e.date.startsWith(`${y}-${pad(i + 1)}`)));
  const vals = months.map(list => ymMode === 'money' ? list.reduce((a, e) => a + (e.price || 0), 0) : list.length), max = Math.max(1, ...vals);
  $('ychart').innerHTML = vals.map((v, i) => `<button data-sm="${i}" aria-pressed="${per === 'month' && i === m}" aria-label="${i + 1}월 ${ymMode === 'money' ? won(v) : v + '회'}"><span class="v">${v ? (ymMode === 'money' ? (v >= 10000 ? Math.round(v / 10000) + '만' : v) : v) : ''}</span><span class="b${ymMode === 'money' ? ' m' : ''}" style="height:${v ? Math.max(6, v / max * 100) : 3}%"></span><span class="m">${i + 1}</span></button>`).join('');
  // 요약
  const views = viewsFor(), A = analyze(views);
  const favNames = new Set(favs.map(f => f.name));
  $('kpis').innerHTML = [
    ['모은 티켓', `${views.length}장`, per === 'month' ? '이달' : per === 'year' ? '올해' : '지금까지'],
    ['쓴 돈', won(A.money), views.length ? `1회 평균 ${won(Math.round(A.money / views.length))}` : ''],
    ['평균 만족도', A.rated ? '★ ' + A.avg.toFixed(1) : '–', A.rated ? `${A.rated}회 평가` : '별을 매겨 보세요'],
    ['만난 배우', `${A.people.length}명`, '']
  ].map(([k, v, s2]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${esc(v)}</div><div class="s">${esc(s2)}</div></div>`).join('');
  // 배우 순위
  const key = rsort === 'money' ? 'money' : rsort === 'love' ? 'love' : 'count';
  const rows = A.people.sort((a, b) => b[key] - a[key] || b.count - a.count || (favNames.has(b.name) ? 1 : 0) - (favNames.has(a.name) ? 1 : 0) || a.name.localeCompare(b.name, 'ko'));
  if (rows.length) {
    const pm = Math.max(1, rows[0][key]);
    $('srank').innerHTML = rows.slice(0, 20).map(p => `<div class="rrow${favNames.has(p.name) ? ' fav' : ''}"><div class="nm">${esc(p.name)}${p.roles.length ? `<small>${esc(p.roles.join(', '))}</small>` : ''}</div><div class="tr"><i style="width:${Math.max(6, p[key] / pm * 100)}%"></i></div><div class="ct">${rsort === 'money' ? won(p.money) : rsort === 'love' ? '♥ ' + p.love : p.count + '회'}<small>${rsort === 'count' ? (p.money ? won(p.money) : '') : p.count + '회'}${p.avg ? ' · ★' + p.avg.toFixed(1) : ''}</small></div></div>`).join('');
  } else $('srank').innerHTML = `<p class="empty">${views.length ? '캐스팅을 알 수 없는 관람만 있어요. 관람 일정을 애정배우 작품과 연결해 주세요.' : '이 기간엔 관람 기록이 없어요. 내 일정에서 ‘애정배우 공연 보러 가요’로 넣어 보세요.'}</p>`;
  // 작품별
  const sh = A.shows.sort((a, b) => b.count - a.count || b.money - a.money);
  $('sshows').innerHTML = sh.length ? sh.map(s2 => `<div class="shrow"><span class="dot" style="background:${okColor(s2.color)};width:12px;height:12px"></span><div class="t">${esc(s2.title)}</div><div class="m">${s2.count}회${s2.money ? ' · ' + won(s2.money) : ''}${s2.rn ? `<br>★ ${(s2.rs / s2.rn).toFixed(1)}` : ''}</div></div>`).join('') : '<p class="empty">아직 없어요.</p>';
  // 한눈에 보기
  const L = [];
  if (views.length) {
    const byC = [...rows].sort((a, b) => b.count - a.count)[0], byM = [...rows].sort((a, b) => b.money - a.money)[0], byL = [...rows].sort((a, b) => b.love - a.love)[0];
    const fv = rows.find(r => favNames.has(r.name));
    if (fv) L.push(`애정배우 ${fv.name} 배우는 ${fv.count}번 봤고, ${fv.money ? won(fv.money) + '을 썼어요' : '티켓값은 아직 안 적었어요'}.`);
    const co = rows.filter(r => !favNames.has(r.name)).sort((a, b) => b.count - a.count)[0];
    if (co) L.push(`함께 나온 배우 중엔 ${co.name}${co.roles[0] ? `(${co.roles[0]})` : ''} 배우를 ${co.count}번으로 가장 많이 봤어요.`);
    if (byL && byL !== byC) L.push(`만족도까지 치면 애정도 1위는 ${byL.name} 배우예요 (♥ ${byL.love}).`);
    if (byM && byM.money && byM !== fv) L.push(`가장 많이 쓴 배우는 ${byM.name} 배우예요 (${won(byM.money)}).`);
    const best = views.filter(e => e.rating === 5);
    if (best.length) L.push(`별 5개 준 관람이 ${best.length}번 있어요.`);
    const noPrice = views.filter(e => !e.price).length;
    if (noPrice) L.push(`티켓값이 없는 관람 ${noPrice}회가 있어요. 수정에서 넣으면 지출이 정확해져요.`);
    if (A.partial) L.push(`회차 캐스팅을 못 찾은 관람 ${A.partial}회는 애정배우만 셌어요.`);
    if (A.unknown) L.push(`작품과 연결 안 된 관람 ${A.unknown}회는 배우를 세지 못했어요.`);
  }
  $('sins').classList.toggle('idle', !views.length);
  $('sins').textContent = L.length ? L.join('\n') : '관람 기록이 쌓이면 여기에 요약이 나와요. 오늘 이후 일정은 아직 안 본 거라 세지 않아요.';
  renderAiReport();
}
$('ychart').addEventListener('click', e => { const b = e.target.closest('[data-sm]'); if (!b) return; smonth = new Date(smonth.getFullYear(), +b.dataset.sm, 1); per = 'month'; renderStats(); });
$('sprev').addEventListener('click', () => { smonth = per === 'year' ? new Date(smonth.getFullYear() - 1, smonth.getMonth(), 1) : new Date(smonth.getFullYear(), smonth.getMonth() - 1, 1); renderStats(); });
$('snext').addEventListener('click', () => { smonth = per === 'year' ? new Date(smonth.getFullYear() + 1, smonth.getMonth(), 1) : new Date(smonth.getFullYear(), smonth.getMonth() + 1, 1); renderStats(); });
$('v-report').addEventListener('click', e => {
  const b = e.target.closest('[data-per],[data-ym],[data-sort]'); if (!b) return;
  if (b.dataset.per) per = b.dataset.per;
  if (b.dataset.ym) ymMode = b.dataset.ym;
  if (b.dataset.sort) rsort = b.dataset.sort;
  renderStats();
});

/* ================= ticket book ================= */
let tord = 'new', tshow = 'all';
const posterOfE = e => { const pp = photos.find(p => p.id === 'poster-' + e.id); if (pp) return pp.src; const sh = showOf(e.show); return sh && sh.posters[0] ? sh.posters[0] : ''; };
function renderTickets() {
  if (!$('tlist')) return;
  const all = events.filter(e => isView(e) && e.date <= today).sort(byTime);
  const serial = new Map(all.map((e, i) => [e.id, i + 1]));
  for (const b of document.querySelectorAll('[data-tord]')) b.setAttribute('aria-pressed', b.dataset.tord === tord);
  const keyOf = e => showOf(e.show) ? e.show : 'etc:' + e.title;
  const groups = new Map();
  for (const e of all) { const k = keyOf(e), sh = showOf(e.show); const g = groups.get(k) || {k, title: sh ? sh.title : e.title, color: colorOfE(e), n: 0}; g.n++; groups.set(k, g); }
  if (tshow !== 'all' && !groups.has(tshow)) tshow = 'all';
  $('tfilter').innerHTML = all.length ? `<button type="button" class="tf" data-tshow="all" aria-pressed="${tshow === 'all'}">전체 <b>${all.length}</b></button>` +
    [...groups.values()].sort((a, b) => b.n - a.n).map(g => `<button type="button" class="tf" data-tshow="${esc(g.k)}" aria-pressed="${tshow === g.k}"><span class="dot" style="background:${g.color}"></span>${esc(g.title)} <b>${g.n}</b></button>`).join('') : '';
  let list = tshow === 'all' ? all : all.filter(e => keyOf(e) === tshow);
  if (tord === 'new') list = [...list].reverse();
  const money = list.reduce((a, e) => a + (e.price || 0), 0), rated = list.filter(e => e.rating);
  const first = list.length ? (tord === 'new' ? list[list.length - 1] : list[0]).date : '';
  $('tsum').innerHTML = list.length ? [
    ['🎟', '총 관람 횟수', `${list.length}회`], ['🎭', '관람 작품', `${new Set(list.map(keyOf)).size}편`], ['♡', '최애 작품', (() => { const c = new Map(); for (const e of list) c.set(keyOf(e), (c.get(keyOf(e)) || 0) + 1); const k = [...c].sort((a, b) => b[1] - a[1])[0]?.[0]; return k ? (groups.get(k)?.title || '–') : '–'; })()], ['💰', '총 지출', money ? won(money) : '–']
  ].map(([i, k, v]) => `<div><i>${i}</i><span>${k}</span><b>${esc(v)}</b></div>`).join('') : '';
  if (!list.length) { $('tlist').innerHTML = '<p class="empty">아직 모은 티켓이 없어요. 내 일정에 공연 관람을 넣으면, 그날이 지나고 여기에 티켓으로 쌓여요.</p>'; return; }
  let lastY = '';
  $('tlist').innerHTML = list.map(e => {
    const d = new Date(e.date + 'T00:00'), y = e.date.slice(0, 4), sh = showOf(e.show), c = colorOfE(e), po = posterOfE(e);
    const cast = castOfView(e), rv = S(aiNotes['review-' + e.id]?.text);
    const head = y !== lastY ? `<h3 class="tyear">${y}</h3>` : ''; lastY = y;
    return head + `<button type="button" class="ticket" data-review="${esc(e.id)}" style="--c:${c}" aria-label="${esc(sh ? sh.title : e.title)} ${md(e.date)} 티켓, 후기 보기">` +
      `<div class="tmain">` +
        (po ? `<img class="tpo" src="${esc(po)}" alt="" loading="lazy">` : `<div class="tpo none"><span>${esc((sh ? sh.title : e.title).slice(0, 1))}</span></div>`) +
        `<div class="tinfo"><div class="tkind">${esc(catOf(e))}</div>` +
        `<div class="tt">${esc(sh ? sh.title : e.title)}</div>` +
        `<div class="tdate">${y}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} <span>${WD[d.getDay()]}</span>${e.time ? ' ' + esc(e.time) : ''}</div>` +
        `${e.place || sh?.place ? `<div class="tplace">${esc(e.place || sh.place)}</div>` : ''}` +
        `${cast && cast.length ? `<div class="tcast">${cast.map(x => esc(x.name)).join(' · ')}</div>` : ''}` +
        `${rv ? `<div class="trv">“${esc(rv.slice(0, 50))}${rv.length > 50 ? '…' : ''}”</div>` : ''}` +
        `</div></div>` +
      `<div class="tstub"><div class="tno">No.<b>${pad(serial.get(e.id))}</b></div><div class="tstar">${e.rating ? '★'.repeat(e.rating) + '<i>' + '★'.repeat(5 - e.rating) + '</i>' : '<i>★★★★★</i>'}</div><div class="tprice">${e.price ? won(e.price) : ''}</div><div class="tadmit">ADMIT ONE</div></div>` +
      `</button>`;
  }).join('');
}
$('v-tickets')?.addEventListener('click', e => {
  const o = e.target.closest('[data-tord]'); if (o) { tord = o.dataset.tord; renderTickets(); return; }
  const f = e.target.closest('[data-tshow]'); if (f) { tshow = f.dataset.tshow; renderTickets(); }
});

function render() { if (!me) return; setBanner(); renderMonth(); renderDay(); renderUpcoming(); renderActor(); renderActorCal(); renderFriends(); renderStats(); renderTickets(); }

/* ================= event / perf form ================= */
function fanUI() {
  const f = form; if (!f || f.kind !== 'mine') return;
  $('f-favs').innerHTML = favs.map(v => `<button type="button" class="pick t" data-ffav="${esc(v.id)}" aria-pressed="${f.fav === v.id}">★ ${esc(v.name)}</button>`).join('') || '<span class="flabel">애정배우 탭에서 먼저 등록해 주세요.</span>';
  const date = $('f-date').value;
  let list = f.fav ? showsOn(date, f.fav) : [];
  const running = list.length > 0;
  if (f.fav && !running) list = shows.filter(s => s.actor === f.fav && s.end >= today);
  $('f-showw').hidden = !f.fav;
  $('f-showl').textContent = running ? '이날 공연 중인 작품' : '이날 공연 중인 작품이 없어요 · 다가오는 작품';
  $('f-shows').innerHTML = list.map(s => `<button type="button" class="pick" data-fshow="${esc(s.id)}" style="--c:${s.color}" aria-pressed="${f.show === s.id}">${esc(s.title)}</button>`).join('') || '<span class="flabel">등록된 작품이 없어요.</span>';
  const sh = showOf(f.show);
  const times = sh ? perfs.filter(p => p.show === sh.id && p.date === date && p.time).sort(byTime) : [];
  $('f-timew').hidden = !times.length;
  $('f-times').innerHTML = times.map(p => `<button type="button" class="pick t" data-ftime="${esc(p.time)}" aria-pressed="${$('f-time').value === p.time}">${esc(p.time)}</button>`).join('');
  $('f-pw').hidden = !(sh && sh.posters.length);
  $('f-posters').innerHTML = sh ? sh.posters.map((p, i) => `<button type="button" data-fp="${i}" aria-pressed="${f.poster === p}" aria-label="포스터 ${i + 1}"><img src="${esc(p)}" alt=""></button>`).join('') + `<button type="button" class="none" data-fp="-1" aria-pressed="${!f.poster}">안 넣기</button>` : '';
}
function openForm(kind, ev) {
  const A = kind === 'perf';
  form = {kind, ev: ev || null, fav: A ? (ev?.actor || curFav) : (ev?.fav || ''), show: ev?.show || '', poster: ''};
  if (!A && ev) { const pp = photos.find(p => p.id === 'poster-' + ev.id); form.poster = pp ? pp.src : ''; }
  $('ftitle').textContent = (ev ? '수정 · ' : '추가 · ') + (A ? `${favOf(form.fav)?.name || '배우'} 회차` : '내 일정');
  $('fanbox').hidden = A; $('perfbox').hidden = !A; $('f-titlew').hidden = A; $('f-row2').hidden = A;
  $('f-memol').textContent = A ? '메모 (첫공, 커튼콜 등)' : '메모';
  $('f-title').value = A ? '' : (ev?.title || '');
  $('f-date').value = ev?.date || selected;
  $('f-time').value = ev?.time || '';
  $('f-end').value = !A && ev?.end ? ev.end : ''; $('f-rowend').hidden = A;
  $('f-type').value = ev?.type || 'etc';
  if (!A) { $('f-cat').value = ev ? catOf(ev) : ''; $('f-view').checked = ev ? isView(ev) : false; form.color = ev ? colorOfE(ev) : CCOLORS[0]; catUI(); }
  $('f-place').value = ev?.place || '';
  $('f-memo').value = A ? (ev?.note || '') : (ev?.memo || '');
  $('f-row3').hidden = A; $('f-price').value = !A && ev?.price ? ev.price : ''; form.rating = !A ? (ev?.rating || 0) : 0; starsUI();
  if (A) {
    const opts = shows.filter(s => s.actor === form.fav);
    $('p-show').innerHTML = opts.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('') || '<option value="">먼저 작품을 추가해 주세요</option>';
    const run = showsOn($('f-date').value, form.fav)[0];
    $('p-show').value = ev?.show || run?.id || opts[0]?.id || '';
    $('p-cast').value = ev ? ev.cast.map(c => `${c.role} ${c.name}`.trim()).join('\n') : (favOf(form.fav) ? `${(showOf($('p-show').value)?.role || '').replace(/ 역.*$/, '')} ${favOf(form.fav).name}`.trim() : '');
  }
  $('fdel').hidden = !ev; $('ferr').textContent = '';
  fanUI();
  $('sheet').classList.add('open'); (A ? $('p-show') : $('f-title')).focus();
}
function starsUI() { $('f-stars').innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" aria-pressed="${(form?.rating || 0) >= i}" aria-label="별 ${i}개">★</button>`).join(''); }
$('f-stars').addEventListener('click', e => { const b = e.target.closest('[data-star]'); if (!b || !form) return; const v = +b.dataset.star; form.rating = form.rating === v ? 0 : v; starsUI(); });
function closeForm() { $('sheet').classList.remove('open'); form = null; }
$('fanbox').addEventListener('click', e => {
  const f = form; if (!f) return;
  const fv = e.target.closest('[data-ffav]'), sh = e.target.closest('[data-fshow]'), tm = e.target.closest('[data-ftime]'), pp = e.target.closest('[data-fp]');
  if (fv) { f.fav = f.fav === fv.dataset.ffav ? '' : fv.dataset.ffav; f.show = ''; f.poster = ''; }
  if (sh) {
    const s = showOf(sh.dataset.fshow);
    if (!s) return;
    if (f.show === s.id) { f.show = ''; f.poster = ''; }
    else {
      f.show = s.id; f.poster = s.posters[0] || '';
      $('f-title').value = `${s.title} 관람`; $('f-type').value = 'show'; $('f-view').checked = true; if (!$('f-cat').value) $('f-cat').value = '공연'; if (s.place) $('f-place').value = s.place;
      const ts = perfs.filter(p => p.show === s.id && p.date === $('f-date').value && p.time);
      if (ts.length === 1) $('f-time').value = ts[0].time;
    }
  }
  if (tm) $('f-time').value = tm.dataset.ftime;
  if (pp) { const i = +pp.dataset.fp; f.poster = i >= 0 ? (showOf(f.show)?.posters[i] || '') : ''; }
  fanUI();
});
$('f-date').addEventListener('change', () => { if (form?.kind === 'mine') fanUI(); });
function parseCast(txt) {
  return txt.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 15).map(l => {
    const parts = l.split(/\s+/);
    const name = parts.pop().slice(0, 20), role = parts.join(' ').slice(0, 20);
    return {role, name};
  }).filter(c => c.name);
}
function toast(msg, undo) {
  $('tmsg').textContent = msg; $('tundo').hidden = !undo; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 6000);
}
const failMsg = () => '저장하지 못했어요. 인터넷 연결을 확인해 주세요.';
async function putItem(kind, ev, extra) {
  if (kind === 'perf') { const {id, ...body} = ev; await setDoc(doc(db, 'catalog_perfs', id), body); return; }
  const {id, ...body} = ev;
  const b = writeBatch(db);
  b.set(doc(P.events(me.uid), id), body);
  if (extra?.poster !== undefined) {
    if (extra.poster && body.show) b.set(doc(P.photos(me.uid), 'poster-' + id), {date: body.date, src: extra.poster, poster: true, createdAt: Date.now()});
    else b.delete(doc(P.photos(me.uid), 'poster-' + id));
  }
  await b.commit();
}
async function removeItem(kind, id) {
  if (kind === 'perf') { await deleteDoc(doc(db, 'catalog_perfs', id)); return; }
  const b = writeBatch(db);
  b.delete(doc(P.events(me.uid), id)); b.delete(doc(P.photos(me.uid), 'poster-' + id));
  await b.commit();
}
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!form) return;
  const A = form.kind === 'perf', id = form.ev?.id || newId(A ? 'p' : 'e');
  const date = $('f-date').value;
  if (!date) { $('ferr').textContent = '날짜를 입력해 주세요.'; return; }
  let ev;
  if (A) {
    const show = $('p-show').value;
    if (!show) { $('ferr').textContent = '작품을 먼저 추가해 주세요.'; return; }
    ev = {id, actor: form.fav, show, date, time: $('f-time').value, cast: parseCast($('p-cast').value), note: $('f-memo').value.trim().slice(0, 200)};
  } else {
    const title = $('f-title').value.trim();
    if (!title) { $('ferr').textContent = '제목을 입력해 주세요.'; return; }
    let end = $('f-end').value;
    if (!isDate(end) || end <= date) { if (isDate(end) && end < date) { $('ferr').textContent = '끝나는 날이 시작 날보다 빨라요.'; return; } end = ''; }
    if (end && (new Date(end) - new Date(date)) / 864e5 > 180) { $('ferr').textContent = '연속 일정은 180일까지만 넣을 수 있어요.'; return; }
    ev = {id, date, end, title: title.slice(0, 80), time: $('f-time').value, type: $('f-view').checked ? 'show' : 'etc', cat: ($('f-cat').value.trim() || '기타').slice(0, 20), color: okColor(form.color), at: form.ev?.at || Date.now(), place: $('f-place').value.trim().slice(0, 60), memo: $('f-memo').value.trim().slice(0, 500), fav: form.show ? form.fav : '', show: form.show, price: Math.max(0, Math.min(1e7, Math.round(Number($('f-price').value) || 0))), rating: form.rating || 0};
  }
  const wasEdit = !!form.ev, kind = form.kind, poster = form.poster;
  try {
    await putItem(kind, ev, A ? null : {poster});
    selected = date; const d = new Date(date + 'T00:00'); view = new Date(d.getFullYear(), d.getMonth(), 1); aview = new Date(view);
    closeForm(); render(); toast(wasEdit ? '수정했어요' : (poster && !A && ev.show ? '추가했어요 · 포스터도 넣었어요' : '추가했어요'), false);
  } catch (err) { $('ferr').textContent = failMsg(); }
});
$('fdel').addEventListener('click', async () => {
  if (!form?.ev) return;
  const {kind, ev} = form;
  try { await removeItem(kind, ev.id); lastDeleted = {kind, ev}; closeForm(); toast('삭제했어요', true); }
  catch (err) { $('ferr').textContent = failMsg(); }
});
$('tundo').addEventListener('click', async () => {
  if (!lastDeleted) return;
  try { await putItem(lastDeleted.kind, lastDeleted.ev, null); lastDeleted = null; $('toast').classList.remove('show'); } catch (err) { toast(failMsg(), false); }
});
$('fcancel').addEventListener('click', closeForm);

/* ================= show form ================= */
async function shrink(file, maxSide, quality) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}
async function toDataUrl(file) {
  let url = await shrink(file, 1280, 0.8);
  if (url.length > 800000) url = await shrink(file, 900, 0.7);
  if (url.length > 800000) throw new Error('too big');
  return url;
}
function sUI() {
  const f = sform;
  $('s-colors').innerHTML = PALETTE.map((c, i) => `<label><input type="radio" name="scol" value="${c}" ${f.color === c ? 'checked' : ''} aria-label="색 ${i + 1}"><span style="--c:${c}"></span></label>`).join('');
  $('s-posters').innerHTML = f.posters.map((p, i) => `<div class="pp"><img src="${esc(p)}" alt="포스터 ${i + 1}"><button type="button" data-rmp="${i}" aria-label="포스터 ${i + 1} 빼기">✕</button></div>`).join('') +
    (f.posters.length < 3 ? `<button type="button" class="addp" id="s-add">${f.busy ? '올리는 중…' : '+ 포스터'}</button>` : '');
}
function openShow(s) {
  const used = new Set(shows.map(x => x.color));
  sform = {id: s?.id || newId('s'), ev: s || null, color: s ? s.color : (PALETTE.find(c => !used.has(c)) || PALETTE[0]), posters: s ? [...s.posters] : [], busy: false};
  $('stitle').textContent = s ? '작품 수정' : `작품 추가 · ${favOf(curFav)?.name || ''}`;
  $('s-title').value = s?.title || ''; $('s-role').value = s?.role || ''; $('s-place').value = s?.place || '';
  $('s-start').value = s?.start || selected; $('s-end').value = s?.end || '';
  $('sdel').hidden = !s; $('sdel').dataset.arm = ''; $('sdel').textContent = '작품 삭제';
  $('sdetach').hidden = !s?.actor; $('sdetach').dataset.arm = ''; $('sdetach').textContent = s?.actor ? `${actorOf(s.actor)?.name || '애정배우'} 작품에서 빼기` : ''; $('serr').textContent = '';
  sUI(); $('ssheet').classList.add('open'); $('s-title').focus();
}
function closeShow() { $('ssheet').classList.remove('open'); sform = null; }
$('s-colors').addEventListener('change', e => { if (sform && e.target.name === 'scol') sform.color = e.target.value; });
$('s-posters').addEventListener('click', e => {
  if (!sform) return;
  const rm = e.target.closest('[data-rmp]');
  if (rm) { sform.posters.splice(+rm.dataset.rmp, 1); sUI(); }
  if (e.target.closest('#s-add') && !sform.busy) $('s-file').click();
});
$('s-file').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file || !sform) return;
  const f = sform; f.busy = true; sUI();
  try { f.posters.push(await shrink(file, 700, 0.75)); } catch (err) { $('serr').textContent = '포스터를 읽지 못했어요. JPG나 PNG로 해 주세요.'; }
  f.busy = false; if (sform === f) sUI();
});
$('sform').addEventListener('submit', async e => {
  e.preventDefault();
  const f = sform; if (!f) return;
  const body = {actor: f.ev?.actor || curFav, title: $('s-title').value.trim().slice(0, 60), role: $('s-role').value.trim().slice(0, 60), place: $('s-place').value.trim().slice(0, 60), start: $('s-start').value, end: $('s-end').value, color: f.color, posters: f.posters};
  if (!body.title || !body.start || !body.end) { $('serr').textContent = '작품 이름과 기간을 입력해 주세요.'; return; }
  if (body.end < body.start) { $('serr').textContent = '끝나는 날이 시작하는 날보다 앞이에요.'; return; }
  try { await setDoc(doc(db, 'catalog_shows', f.id), body); closeShow(); toast('작품을 저장했어요', false); } catch (err) { $('serr').textContent = '저장하지 못했어요. 포스터가 너무 크면 하나를 빼 보세요.'; }
});
$('sdel').addEventListener('click', async () => {
  const f = sform; if (!f?.ev) return;
  if ($('sdel').dataset.arm !== '1') { $('sdel').dataset.arm = '1'; $('sdel').textContent = '한 번 더 누르면 삭제 (회차는 남아요)'; return; }
  // 규칙상 지우기가 막혀 있어서 '숨김'으로 지워요 (회차는 남아요)
  try { await updateDoc(doc(db, 'catalog_shows', f.id), {hidden: true}); closeShow(); toast('작품을 지웠어요', false); } catch (err) { $('serr').textContent = failMsg(); }
});
$('scancel').addEventListener('click', closeShow);
$('sdetach').addEventListener('click', async () => {
  const f = sform; if (!f?.ev?.actor) return;
  const who = actorOf(f.ev.actor)?.name || '애정배우';
  if ($('sdetach').dataset.arm !== '1') { $('sdetach').dataset.arm = '1'; $('sdetach').textContent = `한 번 더 누르면 ${who} 작품에서 빠져요`; return; }
  try {
    const b = writeBatch(db);
    b.update(doc(db, 'catalog_shows', f.id), {actor: ''});
    for (const p of perfs) if (p.show === f.id && p.actor === f.ev.actor) b.update(doc(db, 'catalog_perfs', p.id), {actor: ''});
    await b.commit(); closeShow(); toast(`${who} 작품에서 뺐어요 (극과 회차는 남아요)`, false);
  } catch (err) { $('serr').textContent = failMsg(); }
});


/* ================= bulk import ================= */
function parseBulk(txt) {
  const ok = [], bad = [];
  txt.split('\n').map(l => l.trim()).filter(Boolean).forEach((line, i) => {
    const parts = line.split('|').map(x => x.trim());
    const m = /^(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})\s+(\d{1,2}):(\d{2})$/.exec(parts[0] || '');
    let sh = shows.find(s => (s.actor === curFav || !s.actor) && s.title.replace(/\s/g, '') === (parts[1] || '').replace(/\s/g, ''));
    const dflt = $('b-show').value && shows.find(s => s.id === $('b-show').value);
    if (!sh && dflt) { sh = dflt; parts.splice(1, 0, ''); }
    if (!m || !sh) { bad.push(i + 1); return; }
    const date = `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`, time = `${pad(+m[4])}:${m[5]}`;
    const cast = (parts[2] || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 15).map(x => { const p = x.split(/\s+/); const name = p.pop().slice(0, 20); return {role: p.join(' ').slice(0, 20), name}; });
    ok.push({id: `${sh.id}-${date.replace(/-/g, '')}-${time.replace(':', '')}`.slice(0, 60), actor: sh.actor || '', show: sh.id, date, time, cast, note: (parts[3] || '').slice(0, 200)});
  });
  return {ok, bad};
}
function bulkPreview() {
  const {ok, bad} = parseBulk($('b-text').value);
  $('b-preview').textContent = ok.length || bad.length ? `넣을 회차 ${ok.length}개${bad.length ? ` · 못 읽은 줄 ${bad.join(', ')}번 (날짜 시간 | 작품 이름 확인)` : ''}` : '';
  $('bgo').disabled = !ok.length;
}
function bulkPh() {
  const sh = shows.find(s => s.id === $('b-show').value);
  $('b-text').placeholder = sh ? `2026-12-16 20:00 | 역할 이름, 역할 이름 | 메모\n(작품 이름은 안 적어도 돼요: ${sh.title})` : '2026-12-16 20:00 | 앨런 튜링 | 앨런 튜링 주민진, 존 그레이 조성윤 | 첫공';
}
function openBulk(showId) {
  const list = shows.filter(s => (s.actor === curFav && !curPerson) || !s.actor || s.id === showId);
  $('b-show').innerHTML = '<option value="">줄마다 작품 이름 적기</option>' + list.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
  $('b-show').value = showId && list.some(s => s.id === showId) ? showId : '';
  bulkPh();
  $('b-text').value = ''; $('berr').textContent = ''; bulkPreview();
  $('btitle').textContent = '회차 한꺼번에 넣기';
  $('bsheet').classList.add('open'); $('b-text').focus();
}
$('bulkBtn').addEventListener('click', () => openBulk(''));
$('b-show').addEventListener('change', () => { bulkPh(); bulkPreview(); });
$('b-text').addEventListener('input', bulkPreview);
$('bcancel').addEventListener('click', () => $('bsheet').classList.remove('open'));
$('bsheet').addEventListener('click', e => { if (e.target === $('bsheet')) $('bsheet').classList.remove('open'); });
$('bform').addEventListener('submit', async e => {
  e.preventDefault();
  const {ok} = parseBulk($('b-text').value);
  if (!ok.length) return;
  try {
    for (let i = 0; i < ok.length; i += 400) {
      const b = writeBatch(db);
      for (const p of ok.slice(i, i + 400)) { const {id, ...body} = p; b.set(doc(db, 'catalog_perfs', id), body); }
      await b.commit();
    }
    $('bsheet').classList.remove('open'); toast(`회차 ${ok.length}개를 넣었어요`, false);
    const d = new Date(ok[0].date + 'T00:00'); aview = new Date(d.getFullYear(), d.getMonth(), 1); renderActorCal();
  } catch (err) { $('berr').textContent = '넣지 못했어요. 인터넷 연결을 확인해 주세요.'; }
});


/* ================= AI (Gemini via Firebase AI Logic) ================= */
// 2026-12 기준 Firebase AI Logic 문서: gemini-3.8-flash / 3.6-flash / 3.5-flash-lite 는 결제 없이 사용 가능.
// gemini-3.5-flash(→3.6), gemini-2.5-flash(→3.5-flash-lite) 는 다른 모델로 넘어가는 중이라 맨 뒤에 둬요.
const AI_DEPRECATED = ['gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-3.7-flash'];
const MODELS = (() => {
  const want = S(firebaseConfig.aiModel).trim();
  const main = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
  const list = want && !AI_DEPRECATED.includes(want) ? [want, ...main] : [...main, ...(want ? [want] : [])];
  return [...new Set(list)];
})();
const AI_TIMEOUT = 120000;
const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_PWA = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
let aiIdx = 0, aiCache = {}, aiNoStream = false, aiChecked = false;
const aiLog = (...a) => { try { console.log('%c[AI]', 'color:#7B4FD0;font-weight:bold', ...a); } catch (e) {} };
function modelAt(i, plain) {
  const k = i + (plain ? ':plain' : ':think');
  if (!aiCache[k]) {
    const ai = getAI(app, {backend: new GoogleAIBackend()});
    const name = MODELS[i], params = {model: name};
    // Gemini 3.x Flash 는 기본 생각 단계가 길어서 시간이 오래 걸려요 → LOW 로 줄여요 (Lite 는 기본이 가장 낮아요)
    if (!plain && !/lite/.test(name)) params.generationConfig = {thinkingConfig: {thinkingLevel: 'LOW'}};
    aiCache[k] = getGenerativeModel(ai, params, {timeout: AI_TIMEOUT});
  }
  return aiCache[k];
}
function aiInfo(e) {
  const msg = S(e?.message || e?.code || e);
  const status = Number(e?.customErrorData?.status || e?.status || (/\[(\d{3})[ \]]/.exec(msg) || [])[1] || 0) || 0;
  const name = S(e?.name), code = S(e?.code);
  let kind = 'other';
  if (code === 'empty') kind = 'empty';
  else if (name === 'AbortError' || /abort/i.test(msg)) kind = 'abort';
  else if (/failed to fetch|load failed|network|timed? ?out|timeout|ERR_|connection/i.test(msg) && !status) kind = 'network';
  else if (status === 429 || /quota|exhausted|rate.?limit|429/i.test(msg)) kind = 'quota';
  else if (/app.?check/i.test(msg) || status === 401 || status === 403) kind = 'auth';
  else if (status === 400 && /thinking|generation_?config|invalid.?argument|unknown name/i.test(msg)) kind = 'config';
  else if ([404, 500, 502, 503, 504].includes(status) || /not.?found|not supported|unavailable|deprecated|free.?tier|overloaded|internal/i.test(msg)) kind = 'model';
  return {kind, status, name, code, msg: msg.replace(/AIza[\w-]{20,}/g, 'AIza…'), cause: S(e?.cause?.message || e?.customErrorData?.statusText || '')};
}
async function aiCheck() {
  if (aiChecked) return; aiChecked = true;
  aiLog('환경', {online: navigator.onLine, iOS: IS_IOS, 홈화면앱: IS_PWA, 모델순서: MODELS, appCheck: firebaseConfig.recaptchaSiteKey ? '사용(ReCaptcha v3)' : '안 씀 (Firebase 콘솔 App Check = 모니터링이면 정상)', timeout: AI_TIMEOUT + 'ms'});
}
// 콘솔에서 mjAiCheck() 를 치면 모델마다 짧게 불러 봐서 연결 상태를 알려 줘요.
window.mjAiCheck = async () => {
  aiChecked = false; await aiCheck();
  const out = [];
  for (let i = 0; i < MODELS.length; i++) {
    const t0 = Date.now();
    try { const r = await modelAt(i, true).generateContent('ping 이라고만 답해'); out.push({model: MODELS[i], ok: true, ms: Date.now() - t0, text: S(r.response.text()).slice(0, 20)}); }
    catch (e) { const f = aiInfo(e); out.push({model: MODELS[i], ok: false, ms: Date.now() - t0, kind: f.kind, status: f.status, msg: f.msg.slice(0, 160)}); }
  }
  console.table(out); return out;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function aiOnce(i, parts, onText, stream, plain) {
  const m = modelAt(i, plain);
  if (stream) {
    const res = await m.generateContentStream(parts);
    let t = '';
    for await (const c of res.stream) { try { t += c.text(); } catch (e) {} onText(t); }
    if (!t.trim()) { try { const full = await res.response; t = S(full.text()); } catch (e) {} }
    if (!t.trim()) throw {code: 'empty', message: '빈 답이 왔어요'};
    return t.trim();
  }
  const r = await m.generateContent(parts);
  let t = ''; try { t = S(r.response.text()); } catch (e) {}
  if (!t.trim()) throw {code: 'empty', message: '빈 답이 왔어요 (finishReason: ' + S(r.response?.candidates?.[0]?.finishReason) + ')'};
  onText(t.trim());
  return t.trim();
}
async function aiWrite(parts, onText) {
  await aiCheck();
  if (!navigator.onLine) throw {code: 'offline', message: 'offline: 인터넷에 연결되어 있지 않아요'};
  let lastErr;
  const order = [...MODELS.keys()].slice(aiIdx).concat([...MODELS.keys()].slice(0, aiIdx));
  let hardFail = true;
  for (const i of order) {
    let plain = false, stream = !aiNoStream, tries = 0;
    while (tries < 4) {
      const mode = stream ? 'stream' : 'once';
      try {
        aiLog('요청', {model: MODELS[i], mode, thinking: plain || /lite/.test(MODELS[i]) ? '기본' : 'LOW', try: tries + 1});
        const t = await aiOnce(i, parts, onText, stream, plain);
        if (hardFail) aiIdx = i; aiLog('성공', {model: MODELS[i], mode, 글자수: t.length});
        return t;
      } catch (e) {
        lastErr = e; const f = aiInfo(e);
        console.error('[AI] 실패', {model: MODELS[i], mode, try: tries + 1, kind: f.kind, status: f.status || '-', code: f.code || '-', name: f.name || '-', cause: f.cause || '-', message: f.msg});
        tries++;
        if (f.kind === 'config' && !plain) { plain = true; continue; }                   // 생각 설정을 못 알아들으면 설정 없이 다시
        if (stream && ['abort', 'network', 'empty', 'other'].includes(f.kind)) {           // 스트림이 끊기면 한 번에 받기로
          stream = false; if (IS_IOS || IS_PWA) aiNoStream = true; continue;
        }
        if (['abort', 'network'].includes(f.kind) && tries < 4) { await sleep(700 * tries); continue; } // 일시적 오류: 최대 2번 더
        if (!['model', 'quota'].includes(f.kind)) hardFail = false;
        if (f.kind === 'network') throw e;                                                 // 기기 인터넷 문제면 다른 모델도 똑같아서 멈춰요
        break;                                                                              // quota / model / auth / 그 외 → 다음 모델
      }
    }
  }
  throw lastErr;
}
function aiErr(e) {
  const f = aiInfo(e);
  const raw = ` (오류: ${[f.status || '', f.kind, f.msg.replace(/https?:\/\/\S+/g, '').trim().slice(-140)].filter(Boolean).join(' · ')})`;
  if (f.code === 'offline') return '인터넷에 연결되어 있지 않아요. 연결을 확인하고 다시 눌러 주세요.';
  if (f.kind === 'quota') return '오늘 무료 AI 사용량을 다 썼어요. 내일 다시 해 주세요.' + raw;
  if (f.kind === 'abort' || f.kind === 'network') return 'AI 연결이 중간에 끊겼어요. 답을 받는 동안에는 앱을 닫거나 다른 앱으로 넘어가지 말고, 와이파이/데이터를 확인한 뒤 다시 눌러 주세요.' + raw;
  if (/api.?not.?enabled|has not been used|SERVICE_DISABLED/i.test(f.msg)) return 'Firebase에서 AI Logic(Gemini Developer API)이 아직 다 켜지지 않았어요.' + raw;
  if (f.kind === 'auth') return 'Firebase 보안 설정(App Check/API 키) 때문에 막혔어요.' + raw;
  if (f.kind === 'model') return '지금 AI 모델을 쓸 수 없어요. 잠시 뒤 다시 해 주세요.' + raw;
  return 'AI가 답하지 못했어요.' + raw;
}
async function saveNote(id, data) { await setDoc(doc(db, 'users', me.uid, 'prefs', id), data); }
const castLine = e => { const c = castOfView(e); return c && c.length ? c.map(x => `${x.role} ${x.name}`.trim()).join(', ') : ''; };

/* --- 극 후기 반응 --- */
let rv = null;
function openReview(id) {
  const e = events.find(x => x.id === id); if (!e) return;
  rv = {id, busy: false};
  const n = aiNotes['review-' + id] || {};
  $('rtitle').textContent = `후기 · ${e.title}`;
  $('rsub').textContent = `${md(e.date)} ${wdOf(e.date)}요일${e.time ? ' ' + e.time : ''}${castLine(e) ? ' · ' + castLine(e) : ''}`;
  $('r-text').value = S(n.text);
  $('rout').classList.toggle('idle', !n.reply); $('rout').textContent = n.reply ? S(n.reply) : '후기를 쓰고 ‘AI 반응 받기’를 눌러 보세요. 같이 덕질하는 친구처럼 반응해 줘요.';
  $('rerr').textContent = '';
  $('rsheet').classList.add('open'); $('r-text').focus();
}
$('rsave').addEventListener('click', async () => {
  if (!rv) return;
  const n = aiNotes['review-' + rv.id] || {};
  try { await saveNote('review-' + rv.id, {text: $('r-text').value.trim().slice(0, 4000), reply: S(n.reply), at: Date.now()}); toast('후기를 저장했어요', false); $('rsheet').classList.remove('open'); }
  catch (e) { $('rerr').textContent = failMsg(); }
});
$('rgo').addEventListener('click', async () => {
  if (!rv || rv.busy) return;
  const e = events.find(x => x.id === rv.id), text = $('r-text').value.trim();
  if (!text) { $('rerr').textContent = '후기를 먼저 적어 주세요.'; return; }
  const sh = showOf(e.show), fv = actorOf(e.fav || sh?.actor);
  const prompt = `너는 같이 공연 덕질하는 다정한 친구야. 친구가 방금 쓴 관극 후기를 읽고 반응해 줘.
규칙: 반말 말고 친근한 존댓말. 4~6문장. 후기에서 인상 깊었던 장면이나 감정을 구체적으로 짚어서 공감하고, 한 가지는 같이 궁금해하거나 다음 관극을 기대하는 말로 끝내.
후기에 없는 장면이나 사실을 지어내지 마. 배우 이름은 아래 캐스팅이나 후기에 나온 이름만 써. 이모지는 1~2개만.
공연: ${sh ? sh.title : e.title} (${e.date}${e.time ? ' ' + e.time : ''}${e.place ? ', ' + e.place : ''})
${fv ? `애정배우: ${fv.name}${sh?.role ? ' (' + sh.role + ')' : ''}\n` : ''}그날 캐스팅: ${castLine(e) || '정보 없음'}
${e.rating ? `친구가 준 별점: ${e.rating}/5\n` : ''}후기:
${text}`;
  rv.busy = true; $('rgo').disabled = true; $('rerr').textContent = '';
  $('rout').classList.remove('idle'); $('rout').textContent = '읽는 중…';
  try {
    const reply = await aiWrite([prompt], t => { $('rout').textContent = t; });
    await saveNote('review-' + rv.id, {text: text.slice(0, 4000), reply: reply.slice(0, 3000), at: Date.now()});
  } catch (err) { $('rerr').textContent = aiErr(err); const n = aiNotes['review-' + rv.id]; $('rout').textContent = n?.reply || ''; }
  finally { if (rv) rv.busy = false; $('rgo').disabled = false; }
});
$('rcancel').addEventListener('click', () => { $('rsheet').classList.remove('open'); rv = null; });

/* --- AI 하루 정리 --- */
let dj = null;
function openDay() {
  dj = {date: selected, busy: false};
  const n = aiNotes['day-' + selected] || {};
  $('jtitle').textContent = `✨ 하루 정리 · ${md(selected)} ${wdOf(selected)}요일`;
  $('j-note').value = S(n.note);
  $('jout').classList.toggle('idle', !n.summary); $('jout').textContent = n.summary ? S(n.summary) : '오늘 있었던 일을 적고 ‘AI로 정리하기’를 눌러 보세요.';
  const ps = photosOn(selected).filter(p => p.src.startsWith('data:'));
  $('j-phw').hidden = !ps.length; $('jerr').textContent = '';
  $('jsheet').classList.add('open'); $('j-note').focus();
}
$('j-save').addEventListener('click', async () => {
  if (!dj) return;
  const n = aiNotes['day-' + dj.date] || {};
  try { await saveNote('day-' + dj.date, {note: $('j-note').value.trim().slice(0, 4000), summary: S(n.summary), at: Date.now()}); toast('메모를 저장했어요', false); } catch (e) { $('jerr').textContent = failMsg(); }
});
$('j-go').addEventListener('click', async () => {
  if (!dj || dj.busy) return;
  const date = dj.date, note = $('j-note').value.trim(), evs = mineAll(date), ps = perfsOn(date, '*');
  if (!note && !evs.length) { $('jerr').textContent = '메모를 조금이라도 적거나 이날 일정을 넣어 주세요.'; return; }
  const imgs = $('j-ph').checked ? photosOn(date).filter(p => p.src.startsWith('data:')).slice(0, 3).map(p => ({inlineData: {mimeType: p.src.slice(5, p.src.indexOf(';')), data: p.src.slice(p.src.indexOf(',') + 1)}})) : [];
  const reviews = evs.map(e => aiNotes['review-' + e.id]?.text ? `- ${e.title} 후기: ${S(aiNotes['review-' + e.id].text).slice(0, 500)}` : '').filter(Boolean).join('\n');
  const prompt = `너는 공연 팬의 캘린더 앱 'AI 하루 정리' 기능이야. 아래 기록을 보고 다정한 존댓말로 정리해 줘. 기록에 없는 사실은 지어내지 마.
${imgs.length ? `사진 ${imgs.length}장도 함께 보냈어. 분위기만 짧게 반영하고, 사진 속 사람이 누구인지 이름으로 단정하지 마.\n` : ''}날짜: ${date} (${wdOf(date)}요일)${HOL[date] ? ' ' + HOL[date] : ''}
내 일정:
${evs.length ? evs.map(e => `- ${e.time || '시간 미정'} ${e.title}${e.place ? ' @' + e.place : ''}${castLine(e) ? ' (캐스팅: ' + castLine(e) + ')' : ''}${e.rating ? ' 별점 ' + e.rating : ''}${e.memo ? ' 메모: ' + e.memo : ''}`).join('\n') : '(없음)'}
이날 애정배우 회차: ${ps.length ? ps.map(p => `${p.time} ${perfTitle(p)}`).join(', ') : '없음'}
${reviews ? '이날 쓴 후기:\n' + reviews + '\n' : ''}하루 메모:
${note || '(없음)'}

이 형식 그대로, 마크다운 기호 없이:
■ 한 줄 요약
■ 시간순 정리 (· 로 시작하는 줄)
■ 오늘의 하이라이트 (· 2~3개)
■ 하루 돌아보기 (2~4문장)
■ 다음에 챙길 것 (· 1~3개, 없으면 '특별히 없어요')`;
  dj.busy = true; $('j-go').disabled = true; $('jerr').textContent = '';
  $('jout').classList.remove('idle'); $('jout').textContent = '정리하는 중…';
  try {
    const t = await aiWrite([prompt, ...imgs], x => { $('jout').textContent = x; });
    await saveNote('day-' + date, {note: note.slice(0, 4000), summary: t.slice(0, 5000), at: Date.now()});
  } catch (err) { $('jerr').textContent = aiErr(err); $('jout').textContent = S(aiNotes['day-' + date]?.summary); }
  finally { if (dj) dj.busy = false; $('j-go').disabled = false; }
});
$('j-close').addEventListener('click', () => { $('jsheet').classList.remove('open'); dj = null; });
$('dayAi').addEventListener('click', openDay);

/* --- AI 리포트 분석 --- */
let rpBusy = false;
const reportKey = () => `report-${per}-${per === 'year' ? smonth.getFullYear() : per === 'month' ? ymKey(smonth) : 'all'}`;
function renderAiReport() {
  const n = aiNotes[reportKey()];
  $('raiout').hidden = !n?.text && !rpBusy;
  if (!rpBusy) $('raiout').textContent = S(n?.text);
  $('raigo').textContent = rpBusy ? '분석하는 중…' : n?.text ? '✨ 다시 분석하기' : '✨ AI 분석 받기';
  $('raigo').disabled = rpBusy || !viewsFor().length;
}
$('raigo').addEventListener('click', async () => {
  if (rpBusy) return;
  const views = viewsFor(); if (!views.length) return;
  const A = analyze(views), favNames = favs.map(f => f.name), key = reportKey();
  const label = per === 'month' ? `${smonth.getFullYear()}년 ${smonth.getMonth() + 1}월` : per === 'year' ? `${smonth.getFullYear()}년` : '지금까지 전체';
  const top = A.people.sort((a, b) => b.count - a.count).slice(0, 15).map(p => `${p.name}(${p.roles.join('/') || '역할 미상'}): ${p.count}회, ${p.money}원, 애정도 ${p.love}${p.avg ? ', 평균 별점 ' + p.avg.toFixed(1) : ''}`).join('\n');
  const shs = A.shows.map(s2 => `${s2.title}: ${s2.count}회, ${s2.money}원${s2.rn ? ', 평균 별점 ' + (s2.rs / s2.rn).toFixed(1) : ''}`).join('\n');
  const prompt = `공연 팬의 덕질 통계야. 같이 덕질하는 친구처럼 다정하고 재치 있게 분석 코멘트를 써 줘. 존댓말, 5~7문장, 마크다운 기호 없이.
숫자는 아래에 있는 것만 쓰고 계산을 새로 지어내지 마. 배우 이름은 목록에 있는 것만. 지출 이야기는 부담 주지 말고 가볍게.
흥미로운 패턴(자주 고른 상대역 조합, 별점이 높은 작품, 애정배우 외에 자주 본 배우 등)을 1~2개 짚고, 다음 관극 추천 한마디로 끝내.
기간: ${label}
애정배우: ${favNames.join(', ') || '없음'}
관람 ${views.length}회, 총 지출 ${A.money}원, 평균 별점 ${A.rated ? A.avg.toFixed(1) : '없음'}
배우별:
${top}
작품별:
${shs}`;
  rpBusy = true; renderAiReport(); $('raiout').hidden = false; $('raiout').textContent = '통계를 읽는 중…'; $('raierr').textContent = '';
  try {
    const t = await aiWrite([prompt], x => { $('raiout').textContent = x; });
    await saveNote(key, {text: t.slice(0, 4000), at: Date.now()});
  } catch (err) { $('raierr').textContent = aiErr(err); }
  finally { rpBusy = false; renderAiReport(); }
});

/* ================= fav form ================= */
function openFav(f) {
  fvform = {id: f?.id || newId('a'), ev: f || null};
  $('fvtitle').textContent = f ? '애정배우 이름 수정' : '애정배우 등록';
  $('fv-name').value = f?.name || ''; $('fvdel').hidden = !f; $('fvdel').dataset.arm = ''; $('fvdel').textContent = '등록 해제'; $('fverr').textContent = '';
  $('fsheet').classList.add('open'); $('fv-name').focus();
}
function closeFav() { $('fsheet').classList.remove('open'); fvform = null; }
$('fvform').addEventListener('submit', async e => {
  e.preventDefault();
  const f = fvform; if (!f) return;
  const name = $('fv-name').value.trim().slice(0, 30); if (!name) { $('fverr').textContent = '이름을 입력해 주세요.'; return; }
  try {
    const ex = !f.ev && actorByName(name), id = ex ? ex.id : f.id;
    if (!ex) await setDoc(doc(db, 'catalog_actors', id), {name, order: f.ev?.order || Date.now()});
    if (!f.ev) await addFavId(id);
    curFav = id; store.set('mj-fav', curFav); curPerson = ''; closeFav(); render();
  }
  catch (err) { $('fverr').textContent = failMsg(); }
});
$('fvdel').addEventListener('click', async () => {
  const f = fvform; if (!f?.ev) return;
  if ($('fvdel').dataset.arm !== '1') { $('fvdel').dataset.arm = '1'; $('fvdel').textContent = '한 번 더 누르면 해제 (내 목록에서만 빠져요)'; return; }
  try { await removeFavId(f.id); closeFav(); render(); } catch (err) { $('fverr').textContent = failMsg(); }
});
$('fvcancel').addEventListener('click', closeFav);

/* ================= global clicks & keys ================= */
const sheets = {album: () => closeAlbum(), gsheet: () => closeGs(), barsheet: () => closeBar(), rsheet: () => { $('rsheet').classList.remove('open'); rv = null; }, jsheet: () => { $('jsheet').classList.remove('open'); dj = null; }, sheet: closeForm, ssheet: closeShow, fsheet: closeFav, psheet: () => { if (profile) $('psheet').classList.remove('open'); }};
for (const [id, fn] of Object.entries(sheets)) $(id).addEventListener('click', e => { if (e.target === $(id)) fn(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') for (const [id, fn] of Object.entries(sheets)) if ($(id).classList.contains('open')) fn();
  if (!$('lb').classList.contains('open')) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft' && lbList.length > 1) $('lbprev').click();
  if (e.key === 'ArrowRight' && lbList.length > 1) $('lbnext').click();
});
document.addEventListener('click', e => {
  const rvb = e.target.closest('[data-review]');
  if (rvb) { openReview(rvb.dataset.review); return; }
  const b = e.target.closest('[data-edit]');
  if (b) {
    const [k, id] = b.dataset.edit.split(':');
    if (k === 'm') { const ev = events.find(x => x.id === id); if (ev) openForm('mine', ev); }
    else { const p = perfs.find(x => x.id === id); if (p) openForm('perf', p); }
    return;
  }
  const fc = e.target.closest('[data-fav]');
  if (fc) { curFav = fc.dataset.fav; store.set('mj-fav', curFav); curPerson = ''; renderActor(); renderActorCal(); return; }
  const pc = e.target.closest('#favs [data-person]');
  if (pc) { curPerson = ''; renderActor(); renderActorCal(); return; }
  if (e.target.closest('#favFromPerson')) { const ex = actorByName(curPerson); if (ex) { addFavId(ex.id).then(() => { curFav = ex.id; store.set('mj-fav', curFav); curPerson = ''; render(); toast('애정배우로 등록했어요', false); }); } else { openFav(null); $('fv-name').value = curPerson; } return; }
  const vc = e.target.closest('[data-gscastv]');
  if (vc) { const m = MUSICALS.find(x => x.title === vc.dataset.gscastv); if (m) castFor(m); return; }
  const sc = e.target.closest('[data-show]');
  if (sc) { const s = showOf(sc.dataset.show); if (s) openShow(s); return; }
  if (e.target.closest('#favAdd')) openFav(null);
  if (e.target.closest('#favEdit')) openFav(favOf(curFav));
  if (e.target.closest('#addShow2')) openShow(null);
});

/* ================= 극 찾기 ================= */
let gsCtx = 'actor', gsFilter = 'all';
const norm = t => S(t).replace(/\s/g, '').toLowerCase();
function openGs(ctx) {
  gsCtx = ctx; $('gsq').value = ctx === 'form' ? $('f-title').value.replace(/\s*관람$/, '').trim() : '';
  renderGs(); $('gsheet').classList.add('open'); setTimeout(() => $('gsq').focus(), 50);
}
const closeGs = () => $('gsheet').classList.remove('open');
function renderGs() {
  for (const b of document.querySelectorAll('[data-gsf]')) b.setAttribute('aria-pressed', b.dataset.gsf === gsFilter);
  const q = norm($('gsq').value);
  let list = MUSICALS.filter(m => m.end >= today);
  if (gsFilter === 'now') list = list.filter(m => m.start <= today);
  if (gsFilter === 'soon') list = list.filter(m => m.start > today);
  if (q) list = list.filter(m => [m.title, m.place, m.cast].some(x => norm(x).includes(q)));
  list.sort((a, b) => (a.start <= today ? 0 : 1) - (b.start <= today ? 0 : 1) || (a.start <= today ? a.end.localeCompare(b.end) : a.start.localeCompare(b.start)));
  const mine = new Set(shows.map(x => norm(x.title)));
  const dd = k => Math.round((new Date(k + 'T00:00') - new Date(today + 'T00:00')) / 864e5);
  $('gslist').innerHTML = list.length ? list.map(m => {
    const i = MUSICALS.indexOf(m), now = m.start <= today, left = dd(m.end);
    const badge = now ? (left <= 14 ? `<span class="gsb end">막공 D-${left}</span>` : '<span class="gsb now">공연 중</span>') : `<span class="gsb soon">개막 D-${dd(m.start)}</span>`;
    const castHit = q && m.cast && norm(m.cast).includes(q) && !norm(m.title).includes(q);
    return `<li class="gsi"><div class="gst">${m.genre ? `<span class="gsg">${esc(m.genre)}</span>` : ''}${esc(m.title)} ${badge}${mine.has(norm(m.title)) ? '<span class="gsb have">등록됨</span>' : ''}</div>` +
      `<div class="gsm"><span>${esc(m.place)}</span><span class="gsd">${m.start.slice(2).replace(/-/g, '.')} – ${m.end.slice(2).replace(/-/g, '.')}</span></div>` +
      (m.cast ? `<div class="gsc${castHit ? ' hit' : ''}">${esc(m.cast)}</div>` : '') +
      `<div class="gsa">${gsCtx === 'form' ? `<button type="button" class="btn pri" data-gsuse="${i}">이 극으로 채우기</button>`
        : `<button type="button" class="btn" data-gsmine="${i}">내 일정에 넣기</button><button type="button" class="btn" data-gscast="${i}">📋 캐스팅</button>${!curPerson && favOf(curFav) && !mine.has(norm(m.title)) ? `<button type="button" class="btn pri" data-gsshow="${i}">${esc(favOf(curFav).name)} 작품으로</button>` : ''}`}</div></li>`;
  }).join('') : `<li class="empty">${q ? '찾는 극이 없어요. 목록에 없는 극은 직접 입력해 주세요.' : '보여 줄 극이 없어요.'}</li>`;
  $('gsnote').textContent = `${MUSICALS_UPDATED.replace(/-/g, '.')} 기준 대학로·중소극장 뮤지컬 목록이에요. 일정과 캐스팅은 바뀔 수 있으니 예매처에서 꼭 확인하세요.`;
}
$('gsBtn').addEventListener('click', () => openGs('actor'));
$('f-gs').addEventListener('click', () => openGs('form'));
$('gsclose').addEventListener('click', closeGs);
$('gsq').addEventListener('input', renderGs);
$('gsheet').addEventListener('click', e => {
  const f = e.target.closest('[data-gsf]'); if (f) { gsFilter = f.dataset.gsf; renderGs(); return; }
  const b = e.target.closest('[data-gsuse],[data-gsmine],[data-gsshow],[data-gscast]'); if (!b) return;
  const m = MUSICALS[+(b.dataset.gsuse ?? b.dataset.gsmine ?? b.dataset.gsshow ?? b.dataset.gscast)]; if (!m) return;
  if (b.dataset.gscast !== undefined) { castFor(m); return; }
  const day = selected >= m.start && selected <= m.end ? selected : (m.start > today ? m.start : today);
  closeGs();
  if (b.dataset.gsshow !== undefined) {
    openShow(null);
    $('s-title').value = m.title; $('s-place').value = m.place; $('s-start').value = m.start; $('s-end').value = m.end; $('s-role').focus();
    return;
  }
  if (b.dataset.gsmine !== undefined) { openForm('mine'); $('f-date').value = day; }
  $('f-title').value = `${m.title} 관람`; $('f-type').value = 'show'; $('f-view').checked = true; if (!$('f-cat').value) $('f-cat').value = '공연'; $('f-place').value = m.place;
  if (form?.kind === 'mine' && !$('f-date').value) $('f-date').value = day;
  toast(`${m.title} 정보를 채웠어요`, false);
});

async function castFor(m) {
  let sh = shows.find(s => norm(s.title) === norm(m.title));
  if (!sh) {
    const used = new Set(shows.map(x => x.color));
    const id = newId('s'), body = {actor: '', title: m.title, role: '', place: m.place, start: m.start, end: m.end, color: PALETTE.find(c => !used.has(c)) || PALETTE[shows.length % PALETTE.length], posters: []};
    try { await setDoc(doc(db, 'catalog_shows', id), body); } catch (err) { toast('작품을 등록하지 못했어요', false); return; }
    sh = {id, ...body}; if (!shows.some(s => s.id === id)) shows.push(sh);
    toast(`${m.title} 작품을 만들었어요`, false);
  }
  closeGs(); openBulk(sh.id);
}

/* ================= 배너 ================= */
const RR_I = ['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h'];
const RR_V = ['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i'];
const RR_F = ['','k','k','k','n','n','n','t','l','k','m','l','l','l','p','l','m','p','p','t','t','ng','t','t','k','t','p','t'];
function romanize(t) {
  let o = '';
  for (const ch of S(t)) { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) { o += ch; continue; } o += RR_I[Math.floor(c / 588)] + RR_V[Math.floor((c % 588) / 28)] + RR_F[c % 28]; }
  return o.replace(/\s+/g, ' ').trim().toUpperCase();
}
function setBanner() {
  const t = document.body.dataset.tab, fv = favOf(curFav);
  const who = t === 'actor' ? (curPerson || fv?.name || '') : (fv?.name || '');
  const B = {
    mine: who ? [romanize(who), `<b>${esc(who)}</b><span>Musical Actor</span>`] : ['MY CALENDAR', '<span>나의 공연 캘린더</span>'],
    actor: who ? [romanize(who), `<b>${esc(who)}</b><span>Musical Actor</span>`] : ['ACTORS', '<span>배우를 찾아 일정을 모아 봐요</span>'],
    friends: ['TOGETHER', '<b>친구</b><span class="bar">함께 공연을 보고 기록을 나누는 사람들</span>'],
    tickets: ['TICKET BOOK', '<span>관람한 모든 순간을, 한곳에.</span>'],
    report: ['MY REPORT', '<span>나의 공연 생활 리포트</span>']
  }[t] || ['after act.', ''];
  $('bnTitle').textContent = B[0]; $('bnTitle').classList.toggle('long', B[0].length > 11);
  $('bnSub').innerHTML = B[1];
  $('bnSign').textContent = who && (t === 'mine' || t === 'actor') ? who : '';
  $('hero').dataset.tab = t;
}
$('qPhoto').addEventListener('click', () => $('upbtn').click());
$('calAdd').addEventListener('click', () => openForm('mine'));
$('qDay').addEventListener('click', () => $('dayAi').click());

/* ================= 사진첩 ================= */
let abIdx = 0, abLock = 0;
function openAlbum() {
  const y = view.getFullYear();
  $('abtrack').innerHTML = EN.map((n, i) => `<figure class="abslide"><img src="p${pad(PHOTO[i + 1])}.jpg" alt="${i + 1}월 사진" loading="lazy" style="object-position:${POS[i + 1]}"></figure>`).join('');
  $('abthumbs').innerHTML = EN.map((n, i) => `<button type="button" role="tab" data-ab="${i}" aria-label="${i + 1}월"><img src="p${pad(PHOTO[i + 1])}.jpg" alt="" loading="lazy" style="object-position:${POS[i + 1]}"><span>${i + 1}</span></button>`).join('');
  $('album').dataset.y = y;
  $('album').classList.add('open'); document.body.classList.add('noscroll');
  abGo(view.getMonth(), false);
}
function abGo(i, smooth = true) {
  abIdx = (i + 12) % 12;
  const t = $('abtrack'); clearTimeout(abLock); abLock = setTimeout(() => { abLock = 0; }, smooth ? 700 : 50);
  t.scrollTo({left: abIdx * t.clientWidth, behavior: smooth ? 'smooth' : 'auto'});
  abLabel();
}
function abLabel() {
  $('abmonth').textContent = EN[abIdx].toUpperCase();
  $('abno').textContent = `${$('album').dataset.y} · ${abIdx + 1}월 · No. ${abIdx + 1}`;
  for (const b of document.querySelectorAll('[data-ab]')) { const on = +b.dataset.ab === abIdx; b.setAttribute('aria-selected', on); if (on) b.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'}); }
}
const closeAlbum = () => { $('album').classList.remove('open'); document.body.classList.remove('noscroll'); };
let abT = 0;
$('abtrack').addEventListener('scroll', () => { clearTimeout(abT); abT = setTimeout(() => { if (abLock || !$('abtrack').clientWidth) return; const i = Math.max(0, Math.min(11, Math.round($('abtrack').scrollLeft / $('abtrack').clientWidth))); if (i !== abIdx) { abIdx = i; abLabel(); } }, 80); });
$('abthumbs').addEventListener('click', e => { const b = e.target.closest('[data-ab]'); if (b) abGo(+b.dataset.ab); });
$('abprev').addEventListener('click', () => abGo(abIdx - 1));
$('abnext').addEventListener('click', () => abGo(abIdx + 1));
$('abclose').addEventListener('click', closeAlbum);
$('abgo').addEventListener('click', () => { view = new Date(+$('album').dataset.y, abIdx, 1); closeAlbum(); renderMonth(); setTab('mine'); });
$('mimg').addEventListener('click', openAlbum);
$('mimg').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAlbum(); } });
document.addEventListener('keydown', e => {
  if (!$('album').classList.contains('open')) return;
  if (e.key === 'Escape') closeAlbum();
  if (e.key === 'ArrowLeft') abGo(abIdx - 1);
  if (e.key === 'ArrowRight') abGo(abIdx + 1);
});

/* ================= 복복 게임 ================= */
let patN = +store.get('mj-pat', 0) || 0, patTimes = [];
const PAT_WORDS = ['복', '복', '복', '복복', '쓰담', '복!'];
const PAT_MILESTONES = {10: '복복 10번! 몸풀기 끝 ✋', 50: '복복 50번! 손바닥 따끈 🔥', 100: '복복 100번 달성 🎉', 300: '복복 300번… 진정한 복복러 👑', 1000: '복복 1000번!! 전설의 손 🫳✨'};
function patLabel() { $('patcnt').textContent = patN ? `복복 ${patN.toLocaleString('ko-KR')}` : ''; }
function pat(e) {
  e.stopPropagation();
  patN++; store.set('mj-pat', patN); patLabel();
  const now = Date.now(); patTimes = patTimes.filter(t => now - t < 1200); patTimes.push(now);
  const combo = patTimes.length;
  const btn = $('patbtn'); btn.classList.remove('pat'); void btn.offsetWidth; btn.classList.add('pat');
  $('hero').classList.remove('squish'); void $('hero').offsetWidth; $('hero').classList.add('squish');
  const fx = $('patfx'), w = document.createElement('span');
  w.className = 'patword' + (combo >= 5 ? ' big' : '');
  w.textContent = combo >= 8 ? '복복복복!!' : combo >= 5 ? '복복복!' : PAT_WORDS[Math.floor(Math.random() * PAT_WORDS.length)];
  w.style.left = (35 + Math.random() * 30) + '%'; w.style.top = (8 + Math.random() * 18) + '%'; w.style.setProperty('--r', (Math.random() * 30 - 15) + 'deg');
  fx.append(w); setTimeout(() => w.remove(), 900);
  if (combo >= 3) for (let k = 0; k < Math.min(combo - 2, 4); k++) {
    const h = document.createElement('span'); h.className = 'patheart'; h.textContent = ['💕', '💗', '✨', '💖'][k % 4];
    h.style.left = (25 + Math.random() * 50) + '%'; h.style.top = (20 + Math.random() * 30) + '%'; h.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
    fx.append(h); setTimeout(() => h.remove(), 1100);
  }
  if (PAT_MILESTONES[patN]) toast(PAT_MILESTONES[patN], false);
  if (navigator.vibrate) try { navigator.vibrate(8); } catch (err) {}
}
$('patbtn').addEventListener('click', pat);
patLabel();

/* ================= bar popup ================= */
let barCur = null;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-bar]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const dc = b.closest('[data-d]'); if (dc) { selected = dc.dataset.d; renderMonth(); renderDay(); renderActorCal(); }
  openBar(b.dataset.bar);
}, true);
function openBar(key) {
  const [k, ...rest] = key.split(':');
  let t = '', per = '', body = '', c = '';
  if (k === 'm') {
    const ev = events.find(x => x.id === rest.join(':')); if (!ev) return;
    barCur = {k, ev}; c = colorOfE(ev); t = ev.title;
    const sh = showOf(ev.show);
    per = `${md(ev.date)}(${wdOf(ev.date)}) – ${md(ev.end || ev.date)}(${wdOf(ev.end || ev.date)})${ev.time ? ' · ' + ev.time : ''}`;
    body = `<p><span class="dot" style="background:${c}"></span> ${esc(sh ? sh.title : catOf(ev))}${ev.place ? ' · ' + esc(ev.place) : ''}</p>${ev.memo ? `<p class="bm">${esc(ev.memo)}</p>` : ''}`;
  } else {
    const w = sharedEv.find(x => x.id === rest.join(':')); if (!w) return;
    barCur = {k, w}; c = wkColor(w, ''); t = '✨ ' + w.title;
    per = `${md(w.date)}(${wdOf(w.date)})${wkEnd(w) !== w.date ? ` – ${md(wkEnd(w))}(${wdOf(wkEnd(w))})` : ''}${w.time ? ' · ' + w.time : ''}`;
    body = `${w.show ? `<p><span class="dot" style="background:${c}"></span> ${esc(w.show)}</p>` : ''}${w.detail ? `<p class="bm">${esc(w.detail)}</p>` : ''}${okUrl(w.url) ? `<p><a class="wksrc" href="${esc(okUrl(w.url))}" target="_blank" rel="noopener noreferrer">공지 보기 ↗</a></p>` : ''}`;
  }
  $('barcolor').style.background = c; $('bartitle').textContent = t; $('barper').textContent = per; $('barbody').innerHTML = body;
  $('barsheet').classList.add('open');
}
const closeBar = () => { $('barsheet').classList.remove('open'); barCur = null; };
$('barclose').addEventListener('click', closeBar);
$('baredit').addEventListener('click', () => {
  const c = barCur; closeBar(); if (!c) return;
  if (c.k === 'm') openForm('mine', c.ev);
  else { openWk(c.w); setTimeout(() => $('wkform').scrollIntoView({block: 'center', behavior: 'smooth'}), 50); }
});

/* ================= tabs & nav ================= */
const TABS = ['mine', 'actor', 'friends', 'tickets', 'report'];
function setTab(t) {
  document.body.dataset.tab = t;
  for (const b of document.querySelectorAll('.tabs [data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === t);
  $('fab').hidden = !['mine', 'actor'].includes(t);
  $('fab').setAttribute('aria-label', t === 'actor' ? '회차 추가' : '내 일정 추가');
  if (location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t);
  try { setBanner(); } catch (e) {}
  window.scrollTo(0, 0);
}
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (TABS.includes(h) && h !== document.body.dataset.tab) setTab(h); });
$('add').addEventListener('click', () => openForm('mine'));
$('addActor').addEventListener('click', () => openForm('perf'));
$('addShow').addEventListener('click', () => openShow(null));
$('fab').addEventListener('click', () => { if (document.body.dataset.tab === 'actor') { if (favOf(curFav)) openForm('perf'); else openFav(null); } else openForm('mine'); });
$('prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderMonth(); });
$('next').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderMonth(); });
$('today').addEventListener('click', () => { view = new Date(now.getFullYear(), now.getMonth(), 1); selected = today; render(); });
$('aprevm').addEventListener('click', () => { aview = new Date(aview.getFullYear(), aview.getMonth() - 1, 1); renderActorCal(); });
$('anextm').addEventListener('click', () => { aview = new Date(aview.getFullYear(), aview.getMonth() + 1, 1); renderActorCal(); });
$('atoday').addEventListener('click', () => { aview = new Date(now.getFullYear(), now.getMonth(), 1); selected = today; render(); });
$('grid').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; selected = b.dataset.d; renderMonth(); renderDay(); renderActorCal(); });
$('agrid').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; selected = b.dataset.d; renderActorCal(); renderMonth(); renderDay(); });
$('chips').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; hiddenCats.has(k) ? hiddenCats.delete(k) : hiddenCats.add(k); renderChips(); render(); });
$('showActor').addEventListener('change', async e => { prefs.showActor = e.target.checked; renderMonth(); await savePrefs(); });
$('showFriends').addEventListener('change', async e => { prefs.showFriends = e.target.checked; renderMonth(); renderDay(); await savePrefs(); });
$('showPast').addEventListener('change', e => { showPast = e.target.checked; renderActor(); });
$('q').addEventListener('input', renderUpcoming);
function swipe(el, onMove) {
  let sx = 0, sy = 0;
  el.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, {passive: true});
  el.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) onMove(dx < 0 ? 1 : -1);
  }, {passive: true});
}
swipe($('grid'), n => { view = new Date(view.getFullYear(), view.getMonth() + n, 1); renderMonth(); });
swipe($('agrid'), n => { aview = new Date(aview.getFullYear(), aview.getMonth() + n, 1); renderActorCal(); });

/* ================= photos ================= */
$('upbtn').addEventListener('click', () => $('upfile').click());
$('upfile').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length || !me) return;
  const date = selected; $('uperr').textContent = '';
  for (let i = 0; i < files.length; i++) {
    $('upbtn').textContent = `올리는 중 ${i + 1}/${files.length}`; $('upbtn').disabled = true;
    try { const src = await toDataUrl(files[i]); await setDoc(doc(P.photos(me.uid), newId('ph')), {date, src, createdAt: Date.now()}); }
    catch (err) { $('uperr').textContent = '사진을 올리지 못했어요. 다른 사진으로 해 보세요.'; }
  }
  $('upbtn').textContent = '+ 사진 올리기'; $('upbtn').disabled = false;
});
function showLb() {
  const p = lbList[lbIdx]; if (!p) { closeLb(); return; }
  $('lbimg').src = p.src; $('lbimg').alt = `${md(p.date)} 사진`;
  $('lbcount').textContent = `${md(p.date)} · ${lbIdx + 1} / ${lbList.length}${p.poster ? ' · 포스터' : ''}`;
  $('lbprev').hidden = $('lbnext').hidden = lbList.length < 2;
  delArm = false; $('lbdel').textContent = p.poster ? '이날에서 빼기' : '삭제';
}
function closeLb() { $('lb').classList.remove('open'); }
$('pgrid').addEventListener('click', e => {
  const b = e.target.closest('[data-ph]'); if (!b) return;
  lbList = photosOn(selected); lbIdx = +b.dataset.ph; $('lb').classList.add('open'); showLb();
});
$('lbprev').addEventListener('click', () => { lbIdx = (lbIdx - 1 + lbList.length) % lbList.length; showLb(); });
$('lbnext').addEventListener('click', () => { lbIdx = (lbIdx + 1) % lbList.length; showLb(); });
$('lbclose').addEventListener('click', closeLb);
$('lb').addEventListener('click', e => { if (e.target === $('lb')) closeLb(); });
$('lbdel').addEventListener('click', async () => {
  const p = lbList[lbIdx]; if (!p) return;
  if (!delArm) { delArm = true; $('lbdel').textContent = '한 번 더 누르면 지워요'; return; }
  try {
    await deleteDoc(doc(P.photos(me.uid), p.id));
    lbList.splice(lbIdx, 1); if (lbIdx >= lbList.length) lbIdx = lbList.length - 1;
    if (lbList.length) showLb(); else closeLb();
  } catch (err) { $('lbcount').textContent = '지우지 못했어요.'; }
});

/* ================= start ================= */
function catUI() {
  const cats = userCats();
  $('f-catlist').innerHTML = [...cats.keys()].map(n => `<option value="${esc(n)}">`).join('');
  const cols = [...new Set([...CCOLORS, ...cats.values(), form?.color].filter(c => /^#[0-9A-Fa-f]{6}$/.test(c || '')))].slice(0, 18);
  $('f-colors').innerHTML = cols.map(c => `<button type="button" class="csw" data-col="${c}" style="--c:${c}" role="radio" aria-checked="${form?.color?.toLowerCase() === c.toLowerCase()}" aria-label="색 ${c}"></button>`).join('') +
    `<label class="csw cpick" aria-label="다른 색 고르기"><input type="color" id="f-colorc" value="${form?.color || '#7B4FD0'}">＋</label>`;
}
$('f-colors').addEventListener('click', e => { const b = e.target.closest('[data-col]'); if (b && form) { form.color = b.dataset.col; catUI(); } });
$('f-colors').addEventListener('input', e => { if (e.target.id === 'f-colorc' && form) { form.color = e.target.value; for (const b of document.querySelectorAll('#f-colors [data-col]')) b.setAttribute('aria-checked', 'false'); } });
$('f-colors').addEventListener('change', e => { if (e.target.id === 'f-colorc' && form) { form.color = e.target.value; catUI(); } });
$('f-cat').addEventListener('input', () => { const c = userCats().get($('f-cat').value.trim()); if (c && form) { form.color = c; catUI(); } });
renderChips();
setTab(TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'mine');
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
// 새 버전이 올라왔는데 폰이 예전 파일을 붙잡고 있으면, 저장해 둔 파일을 비우고 새로 받아요.
(async () => {
  try {
    const r = await fetch('version.json?t=' + Date.now(), {cache: 'no-store'}); if (!r.ok) return;
    const v = Number((await r.json()).v) || 0; if (v <= APP_V) return;
    const k = 'mj-upd-' + v; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1');
    console.log('[update] 새 버전', v, '현재', APP_V);
    try { for (const c of await caches.keys()) await caches.delete(c); } catch (e) {}
    try { for (const g of await navigator.serviceWorker.getRegistrations()) await g.unregister(); } catch (e) {}
    location.replace(location.pathname.replace(/[^/]*$/, '') + 'index.html?v=' + v + '&r=' + Date.now() + location.hash);
  } catch (e) {}
})();
