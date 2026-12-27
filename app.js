// サイトとランチャーで同じ画面を使う。RIU_TOKEN があれば、ランチャーの中で開かれている
(function () {
  "use strict";
  var token = window.RIU_TOKEN || "", page = document.getElementById("page"), data = null, state = null, shot = 0, drawn = "";
  var ICON = {
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M12 3v11M6.5 9.5 12 15l5.5-5.5M4 20h16"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3.5v17L20.5 12z"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M19 9a8 8 0 1 0 1 5M20 3v6h-6"/></svg>'
  };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function mb(n) { return Math.round(n / 1048576) + "MB"; }
  function day(s) { var p = s.split("-"); return '<time datetime="' + s + '">' + p[0] + "年" + +p[1] + "月" + +p[2] + "日</time>"; }
  function newer(a, b) { var x = a.split("."), y = b.split("."); for (var i = 0; i < 4; i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d > 0; } return false; }
  function game(id) { return data.games.filter(function (g) { return g.id === id; })[0]; }
  function file(g, name) { return "games/" + g.id + "/" + name; }
  function paint(g) { return ' style="--mark:' + g.color + ";--ink:" + g.ink + '"'; }
  function talk(text) { var t = document.getElementById("talk"); t.textContent = text; t.className = "on"; clearTimeout(talk.t); talk.t = setTimeout(function () { t.className = ""; }, 3500); }

  // ふつうのブラウザからは、PCに入っているかを直接は見られない。前にダウンロードした版をおぼえておく
  var got = {
    read: function (id) { try { return localStorage.getItem("riu:got:" + id); } catch (e) { return null; } },
    write: function (id, v) { try { if (v) localStorage.setItem("riu:got:" + id, v); else localStorage.removeItem("riu:got:" + id); } catch (e) { /* 保存できないときは、毎回ダウンロードになるだけ */ } }
  };

  /** 今どのボタンを出すか */
  function status(g) {
    var now = token ? state && state.games[g.id] : { installed: got.read(g.id) };
    if (!now) return { kind: token && !state ? "wait" : "get" };
    if (now.busy) return { kind: "busy", phase: now.phase, rate: now.total ? now.done / now.total : 0, done: now.done, total: now.total };
    var s = !now.installed ? "get" : now.running ? "running" : newer(g.latest.version, now.installed) ? "update" : "play";
    return { kind: s, installed: now.installed, error: now.error };
  }

  function button(g) {
    var s = status(g), b = "", say = "", side = "";
    function go(act, icon, label, small) { return '<button class="go" data-act="' + act + '"><span class="l">' + ICON[icon] + label + "</span><small>" + small + "</small></button>"; }
    if (s.kind === "wait") b = '<button class="go" disabled>準備しています…</button>';
    else if (s.kind === "busy") {
      var word = { wait: "準備しています", download: "ダウンロード中", check: "中身を確かめています", install: "インストール中" }[s.phase] || "準備しています";
      b = '<button class="go load" disabled><span class="bar" style="transform:scaleX(' + (s.phase === "download" ? s.rate : s.phase === "wait" ? 0 : 1) + ')"></span><span class="t"><span class="l">' + word + '</span><small class="num">' + (s.phase === "download" ? Math.floor(s.rate * 100) + "%　" + mb(s.done) + " / " + mb(s.total) : "") + "</small></span></button>";
    }
    else if (s.kind === "get") b = go("install", "down", "ダウンロード", "Windows 用　" + mb(g.latest.size));
    else if (s.kind === "update") {
      b = go("install", "up", "アップデート", s.installed + " → " + g.latest.version + "　" + mb(g.latest.size));
      say = '新しい版が出ています。　<button data-act="play">今の版のまま遊ぶ</button>';
    }
    else if (s.kind === "running") b = '<button class="go" disabled>プレイ中</button>';
    else b = go("play", "play", "プレイ", "バージョン " + s.installed);
    if (token && s.installed && s.kind !== "busy" && s.kind !== "running") side = '<button class="sub" data-act="remove">削除</button>';
    if (!token && s.kind === "play") say = '開かないときは、<button data-act="again">もう一度ダウンロード</button>';
    if (s.error) say = esc(s.error);
    return '<div class="act">' + b + side + "</div>" + (say ? '<p class="say' + (s.error ? " bad" : "") + '">' + say + "</p>" : "");
  }
  function slot(g) { return '<div data-game="' + g.id + '">' + button(g) + "</div>"; }

  // ---------------------------------------------------------------- 押したとき

  function call(act, id) {
    return fetch("/riu/act?do=" + act + "&id=" + id, { method: "POST", headers: { "X-RIU": token } }).then(function (r) { return r.json(); }).then(function (s) { if (s.error) talk(s.error); state = s; refresh(); });
  }
  function dialog(html) {
    var d = document.createElement("div"), before = document.activeElement; d.className = "cover"; d.innerHTML = '<div class="box" role="dialog" aria-modal="true">' + html + "</div>";
    function close() { d.remove(); document.removeEventListener("keydown", key); if (before) before.focus(); }
    function key(e) { if (e.key === "Escape") close(); }
    d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-close]")) close(); });
    document.addEventListener("keydown", key); document.body.appendChild(d); d.querySelector("button").focus(); return d;
  }
  function download(g) {
    if (!/Windows/.test(navigator.userAgent)) { dialog("<h3>Windows のPCで開いてください</h3><p>" + esc(g.title) + ' は Windows 用のゲームです。Mac やスマートフォンでは動きません。</p><button class="btn" data-close>閉じる</button>'); return; }
    var a = document.createElement("a"); a.href = g.setup; a.download = ""; document.body.appendChild(a); a.click(); a.remove();
    got.write(g.id, g.latest.version);
    var zip = g.setup.split("/").pop();
    var d = dialog("<h3>あと少しで遊べます</h3><ol class=\"steps\"><li>ダウンロードされた「" + esc(zip) + "」を右クリックして、「すべて展開」を押す</li><li>出てきた「" + esc(zip.replace(".zip", "")) + "」を開く</li><li>「WindowsによってPCが保護されました」と出たら、「詳細情報」→「実行」を押す</li><li>あとは自動です。ゲームがPCに入り、デスクトップにアイコンができます</li></ol><p class=\"note\">この手順は最初の1回だけです。次からの更新は、「アップデート」を押すだけで終わります。</p><p class=\"note\">ダウンロードの所に警告が出たら、その行の「…」から「保存」や「保持する」を選びます。失敗したときは、<a href=\"" + esc(g.setup) + "\" download>もう一度ダウンロード</a>してください。</p><button class=\"btn\" data-close>わかった</button>");
    d.setAttribute("style", "--mark:" + g.color + ";--ink:" + g.ink); refresh();
  }
  function act(what, g) {
    if (token) {
      if (what === "remove") {
        var d = dialog("<h3>" + esc(g.title) + ' を削除しますか？</h3><p>ゲームをPCから消します。またいつでもダウンロードできます。</p><button class="btn" data-close>やめる</button> <button class="btn" data-yes style="background:var(--lift);color:var(--text)">削除する</button>');
        d.querySelector("[data-yes]").onclick = function () { d.remove(); call("remove", g.id); }; return;
      }
      call(what, g.id); return;
    }
    if (what === "again") { got.write(g.id, null); download(g); return; }
    if (what === "install" && !got.read(g.id)) { download(g); return; }
    // 入れてあるランチャーに頼む
    location.href = "riugames://" + what + "/" + g.id;
    if (what === "install") { got.write(g.id, g.latest.version); refresh(); }
    talk(what === "play" ? "ゲームを開いています" : "ランチャーで更新を始めます");
  }

  // ---------------------------------------------------------------- ページ

  function progress(g) {
    function list(kind, name, items) { return '<div class="' + kind + '"><h3>' + name + "</h3><ul>" + items.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div>"; }
    return '<section class="cols"' + paint(g) + "><h2>" + esc(g.title) + " の進みぐあい</h2>" + list("done", "できた", g.progress.done) + list("now", "今していること", g.progress.now) + list("next", "考えていること", g.progress.next) + "</section>";
  }
  function update(g, u, named) {
    return '<article class="log"' + paint(g) + '><div><span class="v">' + esc(u.version) + "</span>" + day(u.date) + "</div><div><h3>" + (named ? '<a href="#/game/' + g.id + '">' + esc(g.title) + "</a>　" : "") + esc(u.title) + "</h3><ul>" + u.items.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div></article>";
  }
  var pages = {
    "": function () {
      return data.games.map(function (g) {
        var u = g.updates[0];
        return '<section class="feature"' + paint(g) + '><div class="card"><a href="#/game/' + g.id + '"><img src="' + file(g, "thumb.jpg") + '" alt="' + esc(g.title) + '" width="1280" height="720"></a>' + slot(g) + '</div><div class="side"><div><h1>' + esc(g.title) + '</h1><p class="kind">' + esc(g.kind) + '</p></div><p><span class="stage">' + esc(g.stage) + "</span></p><p>" + esc(g.lead) + '</p><a class="more" href="#/game/' + g.id + '">くわしく見る</a><div class="last"><p>' + day(u.date) + "に更新</p><b>" + esc(u.version + "　" + u.title) + "</b></div></div></section>" + progress(g);
      }).join("");
    },
    game: function (id) {
      var g = game(id); if (!g) return '<p class="empty">そのゲームは見つかりません。<a class="more" href="#/">ゲームの一覧へ</a></p>';
      var pics = [["hero.jpg", g.title]].concat(g.shots); shot = Math.min(shot, pics.length - 1);
      return '<div' + paint(g) + '><div class="top"><img src="' + file(g, "icon.png") + '" alt=""><div><h1>' + esc(g.title) + '</h1><span class="kind">' + esc(g.kind) + '</span></div></div><div class="detail"><div><img class="big" id="big" src="' + file(g, pics[shot][0]) + '" alt="' + esc(pics[shot][1]) + '"><p class="cap" id="cap">' + esc(pics[shot][1]) + '</p><div class="strip">' + pics.map(function (p, i) { return '<button data-shot="' + i + '" class="' + (i === shot ? "on" : "") + '" aria-label="' + esc(p[1]) + '"><img src="' + file(g, p[0]) + '" alt=""></button>'; }).join("") + '</div></div><aside class="buy"><img src="' + file(g, "thumb.jpg") + '" alt="">' + slot(g) + '<div class="in"><p>' + esc(g.lead) + "</p><dl><dt>新しい版</dt><dd>" + esc(g.latest.version) + "</dd><dt>出した日</dt><dd>" + day(g.latest.date) + "</dd><dt>作った人</dt><dd>RIU</dd></dl></div></aside></div>" +
        '<section class="block points">' + g.points.map(function (p) { return "<div><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></div>"; }).join("") + "</section>" +
        '<section class="block"><h2>友だちと遊ぶには</h2><ol class="steps">' + g.friends.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ol></section>" +
        '<section class="block"><h2>更新</h2>' + g.updates.map(function (u) { return update(g, u); }).join("") + "</section></div>" + progress(g) +
        '<section class="block"><h2>操作</h2><div class="keys">' + g.keys.map(function (k) { return "<div><kbd>" + esc(k[0]) + "</kbd><span>" + esc(k[1]) + "</span></div>"; }).join("") + '</div></section><section class="block half"><div><h2>必要なもの</h2><dl>' + g.needs.map(function (n) { return "<dt>" + esc(n[0]) + "</dt><dd>" + esc(n[1]) + "</dd>"; }).join("") + "</dl></div></section>";
    },
    updates: function () {
      var all = []; data.games.forEach(function (g) { g.updates.forEach(function (u) { all.push([g, u]); }); });
      all.sort(function (a, b) { return a[1].date < b[1].date ? 1 : -1; });
      return '<h1 class="title">更新</h1><p class="text">ゲームの新しい版で変わったこと。</p>' + all.map(function (x) { return update(x[0], x[1], true); }).join("");
    },
    diary: function () {
      return '<h1 class="title">制作日誌</h1><p class="text">作っている途中の記録。</p>' + data.diary.map(function (d) { var g = game(d.game); return '<article class="diary">' + day(d.date) + "<div><h3>" + esc(d.title) + '</h3><p class="text">' + esc(d.text) + '</p><a class="kind" href="#/game/' + g.id + '">' + esc(g.title) + "</a></div>" + (d.image ? '<img src="' + file(g, d.image) + '" alt="" loading="lazy">' : "") + "</article>"; }).join("");
    },
    library: function () {
      var mine = data.games.filter(function (g) { var s = status(g); return s.installed || s.kind === "busy"; });
      return '<h1 class="title">ライブラリ</h1><p class="text">このPCに入れたゲーム。</p>' + (mine.length ? mine.map(function (g) { return '<section class="row"' + paint(g) + '><a href="#/game/' + g.id + '"><img src="' + file(g, "thumb.jpg") + '" alt=""></a><div class="mid"><h3>' + esc(g.title) + '</h3><p class="kind">' + esc(g.kind) + "</p></div>" + slot(g) + "</section>"; }).join("") : '<p class="empty">まだゲームがありません。　<a class="more" href="#/">ゲームを見る</a></p>');
    }
  };

  function route() { return location.hash.replace(/^#\/?/, "").split("/"); }
  function draw() {
    if (!data) return;
    var r = route(), make = pages[r[0]] || pages[""], here = location.hash;
    page.innerHTML = make(r[1]);
    if (drawn !== here) { window.scrollTo(0, 0); drawn = here; }
    [].forEach.call(document.querySelectorAll("nav a"), function (a) { var on = a.getAttribute("href") === "#/" + (r[0] === "game" ? "" : r[0]); a.className = on ? "on" : ""; if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    refresh();
  }
  var shape = "";
  function refresh() {
    if (!data) return;
    [].forEach.call(document.querySelectorAll("[data-game]"), function (box) {
      var html = button(game(box.dataset.game)); if (box.last === html) return;
      var focus = box.contains(document.activeElement); box.innerHTML = html; box.last = html;
      if (focus && box.querySelector("button:not([disabled])")) box.querySelector("button:not([disabled])").focus();
    });
    var n = data.games.filter(function (g) { return status(g).kind === "update"; }).length, c = document.getElementById("count"); c.hidden = !n; c.textContent = n; c.title = "アップデートがあります";
    var now = data.games.map(function (g) { var s = status(g); return !!(s.installed || s.kind === "busy"); }).join();
    if (route()[0] === "library" && shape !== now) { shape = now; draw(); } shape = now;
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"), s = e.target.closest("[data-shot]");
    if (b) act(b.dataset.act, game(b.closest("[data-game]").dataset.game));
    if (s) {
      shot = +s.dataset.shot; var g = game(route()[1]), p = shot ? g.shots[shot - 1] : ["hero.jpg", g.title], big = document.getElementById("big");
      big.src = file(g, p[0]); big.alt = p[1]; document.getElementById("cap").textContent = p[1];
      [].forEach.call(document.querySelectorAll("[data-shot]"), function (x) { x.className = x === s ? "on" : ""; });
    }
  });
  window.addEventListener("hashchange", function () { shot = 0; draw(); });

  function poll() {
    fetch("/riu/state", { headers: { "X-RIU": token }, cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) {
      state = s; document.getElementById("ver").textContent = "ランチャー " + s.launcher;
      if (s.go && s.go !== location.hash) location.hash = s.go;
      refresh();
      var busy = Object.keys(s.games).some(function (k) { return s.games[k].busy; }); setTimeout(poll, busy ? 350 : 1000);
    }).catch(function () { setTimeout(poll, 2000); });
  }
  function load() { return fetch("data/games.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (d) { data = d; }); }
  load().then(function () { draw(); if (token) poll(); window.TTAnnounce.checkAndShow(); }).catch(function () { page.innerHTML = '<p class="empty">読みこめませんでした。インターネットを確かめて、もう一度開いてください。</p>'; });
  // 開いたままでも、新しい版に気づけるように
  setInterval(function () { load().then(refresh).catch(function () { }); }, 600000);
})();
