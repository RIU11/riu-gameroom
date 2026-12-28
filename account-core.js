// RIUのゲーム制作部屋のアカウント：ログイン・名前・フレンド・オンライン状態・プレイ時間（サイトとランチャーで共通）
// Firebase（Authentication と Realtime Database）を使う。設定は games.json の firebase（公開してよい値だけ）
// 使い方：window.RIUAccount.start(config)。変わるたびに window に "riu-account" のイベントが届く
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithPopup, signInWithCredential, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, get, set, update, remove, onValue, off, query, orderByKey, startAt, endAt, limitToFirst, onDisconnect, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const NAME = /^[^\s.#$\[\]\/]{2,16}$/;
let auth = null, db = null, stops = [], statusStops = {}, presence = { game: "", on: false }, useOnline = false;
const A = window.RIUAccount = {
  ready: false, user: null, profile: null, friends: [], incoming: [], invites: [], played: {},
  NAME,
  start, signInGoogle, signInGoogleToken, signInEmail, signUpEmail, resetPassword, logout,
  nameFree, setName, search, request, cancel, accept, decline, unfriend, invite, dismissInvite, setPresence, setPlaytime, why
};
const tell = () => window.dispatchEvent(new Event("riu-account"));
const names = {};
async function nameOf(uid) {
  if (names[uid]) return names[uid];
  const s = await get(ref(db, "profiles/" + uid + "/name"));
  return (names[uid] = s.val() || "（名前なし）");
}

// opts.online：オンライン状態を出す（ランチャーだけ。サイトを見ているだけではオンラインにしない）
function start(config, opts) {
  if (auth || !config || !config.apiKey) return;
  useOnline = !!(opts && opts.online);
  const app = initializeApp(config);
  auth = getAuth(app); db = getDatabase(app);
  onAuthStateChanged(auth, (u) => {
    stops.forEach((f) => f()); stops = []; Object.values(statusStops).forEach((f) => f()); statusStops = {};
    A.user = u ? { uid: u.uid, email: u.email || "", google: u.providerData.some((p) => p.providerId === "google.com") } : null;
    A.profile = null; A.friends = []; A.incoming = []; A.invites = []; A.played = {}; Object.keys(sent).forEach((k) => delete sent[k]);
    if (!u) { A.ready = true; tell(); return; }
    watch(u.uid);
  });
}

// ログインした人の物を見張る：名前、フレンドと状態、届いた申請、プレイ時間
function watch(me) {
  const on = (path, fn) => { const r = ref(db, path); onValue(r, fn, () => { }); stops.push(() => off(r)); };
  on("profiles/" + me, (s) => { A.profile = s.val() || { name: "" }; if (A.profile.name) names[me] = A.profile.name; A.ready = true; tell(); if (A.profile.name && useOnline) beOnline(); });
  on("friends/" + me, async (s) => {
    const ids = Object.keys(s.val() || {});
    Object.keys(statusStops).forEach((id) => { if (ids.indexOf(id) < 0) { statusStops[id](); delete statusStops[id]; } });
    const list = await Promise.all(ids.map(async (id) => { const old = A.friends.find((f) => f.uid === id); return old || { uid: id, name: await nameOf(id), status: null }; }));
    A.friends = list;
    ids.forEach((id) => {
      if (statusStops[id]) return;
      const r = ref(db, "status/" + id);
      onValue(r, (st) => { const f = A.friends.find((x) => x.uid === id); if (f) { f.status = st.val(); tell(); } }, () => { });
      statusStops[id] = () => off(r);
    });
    tell();
  });
  on("requests/" + me, async (s) => {
    const v = s.val() || {};
    A.incoming = await Promise.all(Object.keys(v).map(async (id) => ({ uid: id, name: await nameOf(id), at: v[id] })));
    A.incoming.sort((a, b) => b.at - a.at); tell();
  });
  // 部屋への招待（フレンドから。1時間より前の物は出さない）
  on("invites/" + me, async (s) => {
    const v = s.val() || {}, now = Date.now();
    A.invites = (await Promise.all(Object.keys(v).filter((id) => v[id] && now - v[id].at < 3600000).map(async (id) => ({ uid: id, name: await nameOf(id), game: v[id].game, code: v[id].code, at: v[id].at }))))
      .sort((a, b) => b.at - a.at);
    tell();
  });
  on("playtime/" + me, (s) => {
    const v = s.val() || {}; A.played = {};
    Object.keys(v).forEach((g) => { A.played[g] = Object.values(v[g]).reduce((a, b) => a + (+b || 0), 0); });
    tell();
  });
}

// ---------------------------------------------------------------- ログイン
const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return p; };
async function signInGoogle() { const r = await signInWithPopup(auth, google()); return GoogleAuthProvider.credentialFromResult(r); }
function signInGoogleToken(idToken) { return signInWithCredential(auth, GoogleAuthProvider.credential(idToken)); }
function signInEmail(mail, pass) { return signInWithEmailAndPassword(auth, mail, pass); }
function signUpEmail(mail, pass) { return createUserWithEmailAndPassword(auth, mail, pass); }
function resetPassword(mail) { return sendPasswordResetEmail(auth, mail); }
async function logout() { if (A.user) try { await remove(ref(db, "status/" + A.user.uid)); } catch (e) { } presence.on = false; return signOut(auth); }

// Firebase のまちがいを、わかる言葉にする
function why(e) {
  const c = (e && e.code) || "";
  return {
    "auth/invalid-email": "メールアドレスの形がちがいます。",
    "auth/invalid-credential": "メールアドレスかパスワードがちがいます。",
    "auth/wrong-password": "メールアドレスかパスワードがちがいます。",
    "auth/user-not-found": "メールアドレスかパスワードがちがいます。",
    "auth/email-already-in-use": "このメールアドレスは、もう登録されています。「ログイン」から入ってください。",
    "auth/weak-password": "パスワードは6文字以上にしてください。",
    "auth/too-many-requests": "何度もまちがえたので、少し待ってからもう一度ためしてください。",
    "auth/popup-closed-by-user": "ログインの窓が閉じられました。",
    "auth/popup-blocked": "ログインの窓が開けませんでした。ポップアップを許可してください。",
    "auth/network-request-failed": "インターネットを確かめてください。",
    "auth/account-exists-with-different-credential": "このメールアドレスは、別の方法（メールと Google のどちらか）で登録されています。その方法でログインしてください。"
  }[c] || (c === "PERMISSION_DENIED" || /permission/i.test(e && e.message) ? "その操作はできません。" : "うまくいきませんでした。もう一度ためしてください。");
}

// ---------------------------------------------------------------- 名前（同じ名前は付けられない）
async function nameFree(name) {
  if (!NAME.test(name)) return false;
  const s = await get(ref(db, "names/" + name.toLowerCase()));
  return !s.exists() || s.val() === A.user.uid;
}
async function setName(name) {
  name = name.trim();
  if (!NAME.test(name)) throw new Error("名前は2〜16文字で、空白と . # $ [ ] / は使えません。");
  const me = A.user.uid, key = name.toLowerCase(), old = A.profile && A.profile.name;
  const change = { ["names/" + key]: me, ["profiles/" + me + "/name"]: name };
  if (!A.profile || !A.profile.since) change["profiles/" + me + "/since"] = Date.now();
  if (old && old.toLowerCase() !== key) change["names/" + old.toLowerCase()] = null;
  try { await update(ref(db), change); } catch (e) { throw new Error("その名前は、もうほかの人が使っています。"); }
}

// ---------------------------------------------------------------- フレンド
// 名前の始まりで探す。それぞれに、今の関係（friend・sent・received・none）を付ける
async function search(text) {
  const k = text.trim().toLowerCase(); if (k.length < 1) return [];
  const s = await get(query(ref(db, "names"), orderByKey(), startAt(k), endAt(k + "\uf8ff"), limitToFirst(10)));
  const me = A.user.uid, out = [];
  const v = s.val() || {};
  for (const key of Object.keys(v)) {
    const uid = v[key]; if (uid === me) continue;
    let rel = A.friends.some((f) => f.uid === uid) ? "friend" : A.incoming.some((r) => r.uid === uid) ? "received" : "none";
    if (rel === "none") try { if ((await get(ref(db, "requests/" + uid + "/" + me))).exists()) rel = "sent"; } catch (e) { }
    out.push({ uid, name: await nameOf(uid), rel });
  }
  return out;
}
function request(uid) { return set(ref(db, "requests/" + uid + "/" + A.user.uid), Date.now()); }
function cancel(uid) { return remove(ref(db, "requests/" + uid + "/" + A.user.uid)); }
function accept(uid) { const me = A.user.uid; return update(ref(db), { ["friends/" + me + "/" + uid]: true, ["friends/" + uid + "/" + me]: true, ["requests/" + me + "/" + uid]: null }); }
function decline(uid) { return remove(ref(db, "requests/" + A.user.uid + "/" + uid)); }
// 部屋に呼ぶ：相手（フレンドだけ）に、ゲームと部屋の合言葉を送る。相手が参加するか、消すまで残る
function invite(uid, game, code) { return set(ref(db, "invites/" + uid + "/" + A.user.uid), { game: String(game), code: String(code), at: Date.now() }); }
function dismissInvite(uid) { return remove(ref(db, "invites/" + A.user.uid + "/" + uid)); }
function unfriend(uid) { const me = A.user.uid; return update(ref(db), { ["friends/" + me + "/" + uid]: null, ["friends/" + uid + "/" + me]: null }); }

// ---------------------------------------------------------------- オンライン状態（閉じたら自動で消える）
let connStop = null;
function beOnline() {
  if (presence.on || !A.user) return; presence.on = true;
  const me = A.user.uid, mine = ref(db, "status/" + me), conn = ref(db, ".info/connected");
  onValue(conn, (s) => { if (s.val() !== true || !presence.on) return; onDisconnect(mine).remove().then(() => write()); });
  connStop = () => off(conn); stops.push(() => { connStop && connStop(); presence.on = false; });
}
function write() { if (A.user && presence.on) set(ref(db, "status/" + A.user.uid), { state: presence.game ? "playing" : "online", game: presence.game, at: serverTimestamp() }).catch(() => { }); }
function setPresence(game) { game = game || ""; if (presence.game === game) return; presence.game = game; write(); }

// プレイ時間：端末ごとに書いて、全部の合計を出す（PC を変えても、ゲームを消しても残る）
const sent = {};
function setPlaytime(game, device, seconds) {
  if (!A.user || !(seconds > 0) || sent[game] === seconds) return;
  sent[game] = seconds; set(ref(db, "playtime/" + A.user.uid + "/" + game + "/" + device), Math.round(seconds)).catch(() => { delete sent[game]; });
}

window.dispatchEvent(new Event("riu-account-loaded"));
