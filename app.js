// サイトの画面。ゲームの紹介と、ランチャーのダウンロードだけ。ゲームを入れる・遊ぶ・更新するのは、ランチャー（launcher/ui）の役目
(function () {
  "use strict";
  var page = document.getElementById("page"), data = null, shot = 0, drawn = "";
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M12 3v11M6.5 9.5 12 15l5.5-5.5M4 20h16"/></svg>';
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function day(s) { var p = s.split("-"); return '<time datetime="' + s + '">' + p[0] + "年" + +p[1] + "月" + +p[2] + "日</time>"; }
  function game(id) { return data.games.filter(function (g) { return g.id === id; })[0]; }
  function file(g, name) { return "games/" + g.id + "/" + name; }
  function paint(g) { return ' style="--mark:' + g.color + ";--ink:" + g.ink + '"'; }


  function slot(g) { return '<div class="act"><button class="go" data-get="' + g.id + '"><span class="l">' + ICON + "今すぐダウンロード</span><small>無料　Windows 用</small></button></div>"; }

  // ---------------------------------------------------------------- 押したとき

  function dialog(html) {
    var d = document.createElement("div"), before = document.activeElement; d.className = "cover"; d.innerHTML = '<div class="box" role="dialog" aria-modal="true">' + html + "</div>";
    function close() { d.remove(); document.removeEventListener("keydown", key); if (before) before.focus(); }
    function key(e) { if (e.key === "Escape") close(); }
    d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-close]")) close(); });
    document.addEventListener("keydown", key); document.body.appendChild(d); d.querySelector("button").focus(); return d;
  }
  function download(g) {
    if (!/Windows/.test(navigator.userAgent)) { dialog('<h3>Windows のPCで開いてください</h3><p>ランチャーとゲームは、Windows 用です。Mac やスマートフォンでは動きません。</p><button class="btn" data-close>閉じる</button>'); return; }
    var a = document.createElement("a"); a.href = data.launcher.setup; a.download = ""; document.body.appendChild(a); a.click(); a.remove();
    var zip = data.launcher.setup.split("/").pop();
    var d = dialog("<h3>RIU-Gameランチャーをダウンロードしています</h3><ol class=\"steps\"><li>ダウンロードされた「" + esc(zip) + "」を右クリックして、「すべて展開」を押す</li><li>出てきた「" + esc(zip.replace(".zip", "")) + "」を開く</li><li>「WindowsによってPCが保護されました」と出たら、「詳細情報」→「実行」を押す</li><li>ランチャーが開きます。「ストア」で" + (g ? " " + esc(g.title) + " " : "ゲーム") + "を選び、「ゲームをダウンロード」を押す</li></ol><p class=\"note\">もうランチャーが入っている人は、デスクトップの「RIU-Gameランチャー」を開いてください。</p><p class=\"note\">ダウンロードの所に警告が出たら、その行の「…」から「保存」や「保持する」を選びます。失敗したときは、<a href=\"" + esc(data.launcher.setup) + "\" download>もう一度ダウンロード</a>してください。</p><button class=\"btn\" data-close>わかった</button>");
    if (g) d.setAttribute("style", "--mark:" + g.color + ";--ink:" + g.ink);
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
    // 最初の画面：主なゲームを、窓いっぱいの絵で並べる。3つをこえたら横に送る
    "": function () {
      return '<div class="panels" style="--n:' + Math.min(3, data.games.length) + '">' + data.games.map(function (g) {
        return '<a class="panel" href="#/game/' + g.id + '"' + paint(g) + '><img src="' + file(g, "hero.jpg") + '" alt=""><div><h1>' + esc(g.title) + "</h1><p>" + esc(g.kind) + '</p><span class="open">くわしく見る ›</span></div></a>';
      }).join("") + "</div>" + (data.games.length > 3 ? '<button class="side-go" data-side="-1" aria-label="前のゲーム">‹</button><button class="side-go next" data-side="1" aria-label="次のゲーム">›</button>' : "");
    },
    game: function (id) {
      var g = game(id); if (!g) return '<p class="empty">そのゲームは見つかりません。<a class="more" href="#/">ゲームの一覧へ</a></p>';
      var pics = [["hero.jpg", g.title]].concat(g.shots); shot = Math.min(shot, pics.length - 1);
      return '<a class="back" href="#/">ゲームの一覧へもどる</a><div' + paint(g) + '><div class="top"><img src="' + file(g, "icon.png") + '" alt=""><div><h1>' + esc(g.title) + '</h1><span class="kind">' + esc(g.kind) + '</span></div></div><div class="detail"><div><img class="big" id="big" src="' + file(g, pics[shot][0]) + '" alt="' + esc(pics[shot][1]) + '"><p class="cap" id="cap">' + esc(pics[shot][1]) + '</p><div class="strip">' + pics.map(function (p, i) { return '<button data-shot="' + i + '" class="' + (i === shot ? "on" : "") + '" aria-label="' + esc(p[1]) + '"><img src="' + file(g, p[0]) + '" alt=""></button>'; }).join("") + '</div></div><aside class="buy"><img src="' + file(g, "thumb.jpg") + '" alt="">' + slot(g) + '<div class="in"><p>' + esc(g.lead) + "</p><dl><dt>新しい版</dt><dd>" + esc(g.latest.version) + "</dd><dt>出した日</dt><dd>" + day(g.latest.date) + "</dd><dt>作った人</dt><dd>RIU</dd></dl></div></aside></div>" +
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
    }
  };

  function route() { return location.hash.replace(/^#\/?/, "").split("/"); }
  function draw() {
    if (!data) return;
    var r = route(), make = pages[r[0]] || pages[""], here = location.hash;
    page.innerHTML = make(r[1]); page.className = make === pages[""] ? "wide" : "";
    if (drawn !== here) { window.scrollTo(0, 0); drawn = here; }
    [].forEach.call(document.querySelectorAll("nav a"), function (a) { var on = a.getAttribute("href") === "#/" + (r[0] === "game" ? "" : r[0]); a.className = on ? "on" : ""; if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-get]"), side = e.target.closest("[data-side]"), s = e.target.closest("[data-shot]");
    if (b) download(game(b.dataset.get));
    if (side) { var row = document.querySelector(".panels"); row.scrollBy({ left: side.dataset.side * row.firstChild.offsetWidth, behavior: "smooth" }); }
    if (s) {
      shot = +s.dataset.shot; var g = game(route()[1]), p = shot ? g.shots[shot - 1] : ["hero.jpg", g.title], big = document.getElementById("big");
      big.src = file(g, p[0]); big.alt = p[1]; document.getElementById("cap").textContent = p[1];
      [].forEach.call(document.querySelectorAll("[data-shot]"), function (x) { x.className = x === s ? "on" : ""; });
    }
  });
  window.addEventListener("hashchange", function () { shot = 0; draw(); });

  function load() { return fetch("data/games.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (d) { data = d; }); }
  load().then(function () { draw(); window.TTAnnounce.checkAndShow(); }).catch(function () { page.innerHTML = '<p class="empty">読みこめませんでした。インターネットを確かめて、もう一度開いてください。</p>'; });
})();
