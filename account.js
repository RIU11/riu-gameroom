// サイトのアカウントの画面（#/account）と、ランチャーの Google ログインの中つぎ（#/link）
// 中身（ログイン・フレンドなど）は account-core.js（window.RIUAccount）。ここは画面だけ
(function () {
  "use strict";
  var shown = "", timer = 0, lastFind = "";
  function A() { return window.RIUAccount; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function games() { return (window.RIUSiteData || {}).games || []; }
  function hours(sec) { return sec < 3600 ? Math.floor(sec / 60) + "分" : (Math.round(sec / 360) / 10).toFixed(1).replace(/\.0$/, "") + "時間"; }
  function title(id) { var g = games().filter(function (x) { return x.id === id; })[0]; return g ? g.title : id; }
  function say(id, text, bad) { var el = $(id); if (el) { el.className = "said" + (bad ? " bad" : ""); el.textContent = text; } }
  function q() { var m = /\?(.*)$/.exec(location.hash); var o = {}; if (m) m[1].split("&").forEach(function (p) { var kv = p.split("="); o[kv[0]] = decodeURIComponent(kv[1] || ""); }); return o; }

  // ---------------------------------------------------------------- 画面の形
  var screens = {
    wait: function () { return '<p class="empty">読みこんでいます…</p>'; },
    off: function () { return '<p class="empty">アカウントは、まだ準備しています。</p>'; },
    login: function () {
      return '<div class="acc-login"><h1 class="title">ログイン</h1><p class="text">ログインすると、サイトとランチャーで同じアカウントが使えます。フレンドを追加して、オンラインかどうかを見られます。プレイ時間は、ゲームを消しても残ります。</p>' +
        '<button class="btn google" data-acc="google">' + G + 'Google でログイン</button><div class="or"><span>または</span></div>' +
        '<form data-acc-form="mail"><div class="tabs2"><button type="button" class="on" data-mode="in">ログイン</button><button type="button" data-mode="up">新しく登録</button></div>' +
        '<label class="f"><span>メールアドレス</span><input type="email" name="mail" required autocomplete="email"></label><label class="f"><span>パスワード<small>6文字以上</small></span><input type="password" name="pass" required minlength="6" autocomplete="current-password"></label>' +
        '<div class="two"><button class="btn" type="submit">ログイン</button><button class="link" type="button" data-acc="forgot">パスワードを忘れた</button></div><p class="said" id="acc-said"></p></form></div>';
    },
    name: function () {
      return '<div class="acc-login"><h1 class="title">名前を決める</h1><p class="text">フレンドに見える名前です。ほかの人と同じ名前は使えません。あとから変えられます。</p><form data-acc-form="name"><label class="f"><span>名前<small>2〜16文字。空白と . # $ [ ] / は使えません</small></span><input name="name" required maxlength="16" autocomplete="nickname"></label><div class="two"><button class="btn" type="submit" disabled>決める</button></div><p class="said" id="acc-said"></p></form></div>';
    },
    home: function () {
      var a = A();
      return '<h1 class="title">アカウント</h1><div class="acc-grid"><div>' +
        '<section class="card acc-me"><div><b id="acc-name">' + esc(a.profile.name) + '</b><small>' + esc(a.user.email) + (a.user.google ? "（Google）" : "") + '</small></div><div class="two"><button class="btn quiet" data-acc="rename">名前を変える</button><button class="btn quiet" data-acc="logout">ログアウト</button></div><form data-acc-form="rename" hidden><label class="f"><span>新しい名前</span><input name="name" maxlength="16" value="' + esc(a.profile.name) + '"></label><div class="two"><button class="btn" type="submit">変える</button></div><p class="said" id="acc-said"></p></form></section>' +
        '<section class="card"><h2>プレイ時間</h2><div id="acc-time"></div><p class="note">ランチャーで遊んだ時間です。ゲームを消しても、PC を変えても残ります。</p></section></div><div>' +
        '<section class="card" id="acc-inv-card" hidden><h2>部屋への招待</h2><div id="acc-inv"></div></section>' +
        '<section class="card"><h2>届いた申請</h2><div id="acc-in"></div></section>' +
        '<section class="card"><h2>フレンド</h2><div id="acc-friends"></div><p class="note">ランチャーを開いている人はオンライン、遊んでいる人は「プレイ中」と出ます。</p></section>' +
        '<section class="card"><h2>フレンドを探す</h2><label class="f"><span>名前で探す</span><input id="acc-find" autocomplete="off" placeholder="名前の始めを入れる"></label><div id="acc-found"></div></section></div></div>';
    },
    link: function () {
      return '<div class="acc-login"><h1 class="title">ランチャーでログイン</h1><p class="text">下のボタンで Google にログインすると、ランチャーにもどります。</p><button class="btn google" data-acc="link">' + G + 'Google でログインして、ランチャーにもどる</button><p class="said" id="acc-said"></p></div>';
    }
  };
  var G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function which() {
    var a = A(), r = location.hash.replace(/^#\/?/, "").split("?")[0];
    if (r === "link") return a && a.ready ? "link" : "wait";
    if (!a) return (window.RIUSiteData && !window.RIUSiteData.firebase) ? "off" : "wait";
    if (!a.ready) return "wait";
    if (!a.user) return "login";
    if (!a.profile || !a.profile.name) return "name";
    return "home";
  }
  // 画面の形が変わったときだけ作り直す（入力中の文字が消えないように）。一覧は中だけ書きかえる
  function paint() {
    var box = $("acc"); if (!box) { shown = ""; return; }
    var s = which(); if (s !== shown) { box.innerHTML = screens[s](); shown = s; var f = box.querySelector("input"); if (f && s !== "home") f.focus(); }
    if (s !== "home") return;
    var a = A();
    var t = games().map(function (g) { var sec = a.played[g.id] || 0; return '<div class="acc-row"><b>' + esc(g.title) + "</b><span>" + (sec >= 60 ? hours(sec) : "まだ遊んでいません") + "</span></div>"; }).join("");
    if ($("acc-time")) $("acc-time").innerHTML = t;
    // 招待：ランチャーでは「参加」でゲームが開いて、その部屋に入る。サイトでは知らせるだけ
    $("acc-inv-card").hidden = !a.invites.length;
    $("acc-inv").innerHTML = a.invites.map(function (v) { return '<div class="acc-row"><b>' + esc(v.name) + '</b><span>' + esc(title(v.game)) + '</span><span class="two">' + (window.RIUAccountJoin ? '<button class="btn small" data-acc-join="' + v.uid + '">参加</button>' : "") + '<button class="btn small quiet" data-acc-dismiss="' + v.uid + '">消す</button></span></div>'; }).join("") + (window.RIUAccountJoin ? "" : '<p class="note">ランチャーから参加できます。</p>');
    $("acc-in").innerHTML = a.incoming.length ? a.incoming.map(function (r) { return '<div class="acc-row"><b>' + esc(r.name) + '</b><span class="two"><button class="btn small" data-acc-accept="' + r.uid + '">承認</button><button class="btn small quiet" data-acc-decline="' + r.uid + '">拒否</button></span></div>'; }).join("") : '<p class="note">今はありません。</p>';
    var fr = a.friends.slice().sort(function (x, y) { return rank(y) - rank(x) || x.name.localeCompare(y.name); });
    $("acc-friends").innerHTML = fr.length ? fr.map(function (f) { var st = f.status || {}; return '<div class="acc-row"><b><i class="dot ' + (st.state || "off") + '"></i>' + esc(f.name) + '</b><span class="st-text">' + (st.state === "playing" ? esc(title(st.game)) + " をプレイ中" : st.state === "online" ? "オンライン" : "オフライン") + '</span><button class="link" data-acc-unfriend="' + f.uid + '" data-name="' + esc(f.name) + '">外す</button></div>'; }).join("") : '<p class="note">まだいません。下の「フレンドを探す」から申請できます。</p>';
    $("acc-name").textContent = a.profile.name;
  }
  function rank(f) { var s = (f.status || {}).state; return s === "playing" ? 2 : s === "online" ? 1 : 0; }

  function find(text) {
    var out = $("acc-found"); lastFind = text;
    if (!text.trim()) { out.innerHTML = ""; return; }
    A().search(text).then(function (list) {
      if (lastFind !== text) return;
      out.innerHTML = list.length ? list.map(function (p) {
        var b = { none: '<button class="btn small" data-acc-request="' + p.uid + '">申請</button>', sent: '<button class="btn small quiet" data-acc-cancel="' + p.uid + '">申請済み（取り消す）</button>', received: '<button class="btn small" data-acc-accept="' + p.uid + '">承認</button>', friend: "<span>フレンド</span>" }[p.rel];
        return '<div class="acc-row"><b>' + esc(p.name) + "</b>" + b + "</div>";
      }).join("") : '<p class="note">見つかりません。</p>';
    }).catch(function () { out.innerHTML = '<p class="note">探せませんでした。</p>'; });
  }

  // ---------------------------------------------------------------- 操作
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-acc],[data-mode],[data-acc-accept],[data-acc-decline],[data-acc-request],[data-acc-cancel],[data-acc-unfriend],[data-acc-join],[data-acc-dismiss]"); if (!t || !A()) return;
    var a = A(), d = t.dataset;
    if (d.mode) { var form = t.closest("form"); form.querySelectorAll("[data-mode]").forEach(function (b) { b.classList.toggle("on", b === t); }); form.querySelector("[type=submit]").textContent = d.mode === "up" ? "登録する" : "ログイン"; form.dataset.mode = d.mode; form.pass.autocomplete = d.mode === "up" ? "new-password" : "current-password"; return; }
    var act = d.acc;
    // ランチャーでは、いつものブラウザーでログインしてもらう（窓の中では Google のログインが開けないため）
    if (act === "google" && window.RIUAccountGoogle) window.RIUAccountGoogle().then(function () { say("acc-said", "ブラウザーで Google にログインしてください。終わると、ここにもどります。"); }).catch(function () { say("acc-said", "ブラウザーを開けませんでした。", true); });
    else if (act === "google") a.signInGoogle().catch(function (err) { say("acc-said", a.why(err), true); });
    if (act === "forgot") { var m = document.querySelector("[name=mail]").value.trim(); if (!m) return say("acc-said", "上にメールアドレスを入れてから押してください。", true); a.resetPassword(m).then(function () { say("acc-said", m + " に、パスワードを決め直すメールを送りました。迷惑メールのフォルダーも見てください。"); }).catch(function (err) { say("acc-said", a.why(err), true); }); }
    if (act === "logout") a.logout();
    if (act === "rename") { var f = document.querySelector("[data-acc-form=rename]"); f.hidden = !f.hidden; if (!f.hidden) f.name.focus(); }
    if (act === "link") {
      var o = q(); if (!/^\d{2,5}$/.test(o.port || "") || !/^[0-9a-f]{32}$/.test(o.state || "")) return say("acc-said", "ランチャーから開き直してください。", true);
      say("acc-said", "ログインしています…");
      a.signInGoogle().then(function (cred) { if (!cred || !cred.idToken) throw 0; say("acc-said", "ランチャーにもどっています…"); location.href = "http://localhost:" + o.port + "/riu/oauth?state=" + o.state + "#t=" + encodeURIComponent(cred.idToken); })
        .catch(function (err) { say("acc-said", a.why(err), true); });
    }
    var run = function (p) { t.disabled = true; p.then(function () { if ($("acc-find") && $("acc-find").value) find($("acc-find").value); }).catch(function (err) { t.disabled = false; alert(a.why(err)); }); };
    if (d.accAccept) run(a.accept(d.accAccept));
    if (d.accDecline) run(a.decline(d.accDecline));
    if (d.accRequest) run(a.request(d.accRequest));
    if (d.accCancel) run(a.cancel(d.accCancel));
    if (d.accDismiss) run(a.dismissInvite(d.accDismiss));
    if (d.accJoin) { var v = a.invites.filter(function (x) { return x.uid === d.accJoin; })[0]; if (v) { t.disabled = true; window.RIUAccountJoin(v).then(function () { return a.dismissInvite(v.uid); }).catch(function (err) { t.disabled = false; alert(err && err.message || "ゲームを開けませんでした。"); }); } }
    if (d.accUnfriend && confirm(d.name + " をフレンドから外しますか？")) run(a.unfriend(d.accUnfriend));
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("[data-acc-form]"); if (!f) return; e.preventDefault();
    var a = A(), kind = f.dataset.accForm, go = f.querySelector("[type=submit]");
    if (kind === "mail") {
      var m = f.mail.value.trim(), p = f.pass.value; go.disabled = true; say("acc-said", "確かめています…");
      (f.dataset.mode === "up" ? a.signUpEmail(m, p) : a.signInEmail(m, p)).catch(function (err) { go.disabled = false; say("acc-said", a.why(err), true); });
    }
    if (kind === "name" || kind === "rename") {
      go.disabled = true; say("acc-said", "登録しています…");
      a.setName(f.name.value).then(function () { say("acc-said", "決めました。"); if (kind === "rename") f.hidden = true; go.disabled = false; }).catch(function (err) { go.disabled = false; say("acc-said", err.message, true); });
    }
  });
  document.addEventListener("input", function (e) {
    var a = A(); if (!a) return;
    if (e.target.id === "acc-find") { clearTimeout(timer); var v = e.target.value; timer = setTimeout(function () { find(v); }, 250); }
    var f = e.target.closest("[data-acc-form=name],[data-acc-form=rename]");
    if (f && e.target.name === "name") {
      var v2 = e.target.value.trim(), go = f.querySelector("[type=submit]"); go.disabled = true;
      if (!a.NAME.test(v2)) return say("acc-said", v2 ? "2〜16文字で、空白と . # $ [ ] / は使えません。" : "", !!v2);
      clearTimeout(timer); timer = setTimeout(function () {
        a.nameFree(v2).then(function (ok) { if (e.target.value.trim() !== v2) return; go.disabled = !ok; say("acc-said", ok ? "「" + v2 + "」は使えます。" : "「" + v2 + "」は、もうほかの人が使っています。", !ok); });
      }, 300);
    }
  });

  // ---------------------------------------------------------------- つなぐ
  function boot() { if (window.RIUAccount && window.RIUSiteData && window.RIUSiteData.firebase) window.RIUAccount.start(window.RIUSiteData.firebase, window.RIUAccountOptions); paint(); me(); }
  // 右上のボタン：ログイン中は名前
  function me() { var b = $("me"), a = A(); if (!b) return; b.textContent = a && a.user && a.profile && a.profile.name ? a.profile.name : "ログイン"; }
  window.addEventListener("riu-account-loaded", boot);
  window.addEventListener("riu-data", boot);
  window.addEventListener("riu-account", function () { paint(); me(); });
  window.RIUSiteAccount = { page: function () { shown = ""; setTimeout(paint, 0); return '<div id="acc"></div>'; } };
})();
