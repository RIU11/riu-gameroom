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
    var d = document.createElement("div"), before = document.activeElement; d.className = "cover"; d.innerHTML = '<div class="box" role="dialog" aria-modal="true"><button class="x" data-close aria-label="閉じる"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' + html + "</div>";
    function close() { d.remove(); document.removeEventListener("keydown", key); if (before) before.focus(); }
    function key(e) { if (e.key === "Escape") close(); }
    d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-close]")) close(); });
    document.addEventListener("keydown", key); document.body.appendChild(d); (d.querySelector("textarea,input:not([type=file]):not([type=checkbox]),select") || d.querySelector(".box > .btn, .box button:not(.x)") || d.querySelector("button")).focus(); return d;
  }
  function download(g) {
    if (!/Windows/.test(navigator.userAgent)) { dialog('<h3>Windows のPCで開いてください</h3><p>ランチャーとゲームは、Windows 用です。Mac やスマートフォンでは動きません。</p><button class="btn" data-close>閉じる</button>'); return; }
    var a = document.createElement("a"); a.href = data.launcher.setup; a.download = ""; document.body.appendChild(a); a.click(); a.remove();
    var zip = data.launcher.setup.split("/").pop();
    var d = dialog("<h3>RIU-Game Launcher をダウンロードしています</h3><ol class=\"steps\"><li>ダウンロードされた「" + esc(zip) + "」を右クリックして、「すべて展開」を押す</li><li>出てきた「" + esc(zip.replace(".zip", "")) + "」を開く</li><li>「WindowsによってPCが保護されました」と出たら、「詳細情報」→「実行」を押す</li><li>ランチャーが開きます。「ストア」で" + (g ? " " + esc(g.title) + " " : "ゲーム") + "を選び、「ゲームをダウンロード」を押す</li></ol><p class=\"note\">もうランチャーが入っている人は、デスクトップの「RIU-Gameランチャー」を開いてください。</p><p class=\"note\">ダウンロードの所に警告が出たら、その行の「…」から「保存」や「保持する」を選びます。失敗したときは、<a href=\"" + esc(data.launcher.setup) + "\" download>もう一度ダウンロード</a>してください。</p><button class=\"btn\" data-close>わかった</button>");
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
  // ---------------------------------------------------------------- フィードバック・ヘルプ・お問い合わせ

  function field(label, html, note) { return '<label class="f"><span>' + label + (note ? "<small>" + note + "</small>" : "") + "</span>" + html + "</label>"; }
  var TRAP = '<input class="trap" type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">';
  var CLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.7 3.7 0 0 1 5.2 5.2l-8.9 8.9a1.8 1.8 0 0 1-2.6-2.6L15.5 7"/></svg>';
  var SHOTS = 3, SHOT_MB = 5, SHOT_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  // いちばん下：ロゴと、ゲーム・サイト・サポートの3列のリンクだけ
  function foot() {
    var col = function (h, links) { return "<div><h2>" + h + "</h2><ul>" + links.map(function (l) { return "<li>" + l + "</li>"; }).join("") + "</ul></div>"; };
    document.querySelector("footer").innerHTML = '<div class="foot"><a class="brand" href="#/"><b>RIU</b><span>のゲーム制作部屋</span></a><div class="foot-cols">' +
      col("ゲーム", data.games.map(function (g) { return '<a href="#/game/' + g.id + '">' + esc(g.title) + "</a>"; })) +
      col("サイト", ['<a href="#/">ゲーム一覧</a>', '<a href="#/updates">更新</a>', '<a href="#/diary">制作日誌</a>', '<button data-get="">ランチャーをダウンロード</button>']) +
      col("サポート", ['<a href="#/help">ヘルプ</a>', "<button data-fb>フィードバックを送信</button>", "<button data-ask>お問い合わせ</button>"]) +
      '</div><p class="copy">© ' + new Date().getFullYear() + " RIU</p></div>";
  }
  function feedback() {
    var d = dialog('<h3>フィードバックを送信</h3><form data-form="feedback"><textarea name="message" rows="6" maxlength="4000" required placeholder="不具合の報告、ほしい機能、感想など。できるだけくわしく教えてください。"></textarea>' +
      '<p class="warn"><i>!</i>フィードバックやスクリーンショットに、名前、住所、パスワードなどの個人情報を入れないでください。</p>' +
      '<div class="drop"><label class="attach">' + CLIP + '<input type="file" accept="' + SHOT_TYPES.join(",") + '" multiple>スクリーンショットを添付</label><span>またはここにドラッグ</span></div><div class="thumbs"></div>' +
      '<label class="toggle"><input type="checkbox" name="log" checked><span class="sw"></span><span>環境の情報を送る<small>ブラウザー・OS・画面の大きさ</small></span></label>' +
      '<p class="note">入力した情報は「RIUのゲーム制作部屋」に送信されます</p>' + TRAP +
      '<div class="two"><button class="btn quiet" type="button" data-close>キャンセル</button><button class="btn" type="submit" disabled>送信</button></div><p class="said" role="status"></p></form>');
    var form = d.querySelector("form"), box = d.querySelector(".box"), thumbs = d.querySelector(".thumbs"), go = form.querySelector("[type=submit]"), said = form.querySelector(".said");
    form._files = [];
    function ready() { go.disabled = !form.message.value.trim(); }
    function show() {
      thumbs.innerHTML = form._files.map(function (f, i) { return '<figure><img src="' + f.url + '" alt=""><button type="button" data-drop-shot="' + i + '" aria-label="外す">×</button></figure>'; }).join("");
    }
    function add(list) {
      [].forEach.call(list || [], function (f) {
        if (SHOT_TYPES.indexOf(f.type) < 0) { said.className = "said bad"; said.textContent = "付けられるのは画像（PNG・JPEG・WebP・GIF）だけです。"; return; }
        if (f.size > SHOT_MB * 1048576) { said.className = "said bad"; said.textContent = "1枚 " + SHOT_MB + "MB までです。"; return; }
        if (form._files.length >= SHOTS) { said.className = "said bad"; said.textContent = SHOTS + "枚までです。"; return; }
        form._files.push({ file: f, url: URL.createObjectURL(f) }); said.textContent = "";
      });
      show();
    }
    form.message.addEventListener("input", ready);
    form.querySelector("input[type=file]").addEventListener("change", function (e) { add(e.target.files); e.target.value = ""; });
    thumbs.addEventListener("click", function (e) { var b = e.target.closest("[data-drop-shot]"); if (!b) return; var f = form._files.splice(+b.dataset.dropShot, 1)[0]; URL.revokeObjectURL(f.url); show(); });
    box.addEventListener("dragover", function (e) { e.preventDefault(); box.classList.add("over"); });
    box.addEventListener("dragleave", function (e) { if (!box.contains(e.relatedTarget)) box.classList.remove("over"); });
    box.addEventListener("drop", function (e) { e.preventDefault(); box.classList.remove("over"); add(e.dataTransfer.files); });
    box.addEventListener("paste", function (e) { var f = [].filter.call(e.clipboardData.files || [], function (x) { return /^image\//.test(x.type); }); if (f.length) add(f); });
  }
  function ask() {
    var d = dialog('<h3>お問い合わせ</h3><form data-form="contact">' +
      field("用件", '<input name="subject" required maxlength="120" placeholder="例：ダウンロードできない">') + field("本文", '<textarea name="message" rows="6" required maxlength="4000"></textarea>') +
      field("返信用のメールアドレス", '<input type="email" name="email" required autocomplete="email" maxlength="200">') +
      '<p class="note">返事は、入れてもらったメールアドレスに送ります。メールアドレスは、返事をするときだけに使います。</p>' + TRAP +
      '<div class="two"><button class="btn quiet" type="button" data-close>キャンセル</button><button class="btn" type="submit" disabled>送信</button></div><p class="said" role="status"></p></form>');
    // 用件・本文・メールアドレスが全部うまるまで、送信は押せない
    var form = d.querySelector("form"), go = form.querySelector("[type=submit]");
    form.addEventListener("input", function () { go.disabled = !(form.subject.value.trim() && form.message.value.trim() && MAIL.test(form.email.value.trim())); });
  }
  var MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function about() {
    return { page: location.href, browser: navigator.userAgent, language: navigator.language, screen: screen.width + "×" + screen.height, window: innerWidth + "×" + innerHeight, scale: devicePixelRatio, timezone: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || "", site: (document.querySelector('script[src^="app.js"]') || {}).src || "" };
  }
  // 画像は送る前に小さくする（長い辺 1600、JPEG）。GIF はそのまま
  function shrink(file) {
    return new Promise(function (ok, ng) {
      var rd = new FileReader();
      rd.onload = function () {
        if (file.type === "image/gif") { ok({ type: file.type, data: String(rd.result).split(",")[1] }); return; }
        var img = new Image();
        img.onload = function () {
          var r = Math.min(1, 1600 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
          cv.width = Math.round(img.width * r); cv.height = Math.round(img.height * r);
          cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
          ok({ type: "image/jpeg", data: cv.toDataURL("image/jpeg", 0.85).split(",")[1] });
        };
        img.onerror = ng; img.src = rd.result;
      };
      rd.onerror = ng; rd.readAsDataURL(file);
    });
  }
  // 送り先は自分の Google（Apps Script）。Content-Type を付けないので、そのまま届く
  function send(form) {
    var said = form.querySelector(".said"), go = form.querySelector("[type=submit]"), f = new FormData(form), kind = form.dataset.form, c = data.contact || {};
    if (f.get("botcheck")) return;
    if (!c.gas) { said.className = "said bad"; said.textContent = "送り先を準備しています。もう少し待ってください。"; return; }
    var row = { action: "send", kind: kind, body: String(f.get("message") || "").trim() };
    if (!row.body) return;
    if (kind === "contact") { row.subject = String(f.get("subject") || "").trim(); row.reply_email = String(f.get("email") || "").trim(); if (!row.subject || !MAIL.test(row.reply_email)) return; }
    else if (f.get("log")) row.info = about();
    var files = form._files || [];
    go.disabled = true; said.className = "said"; said.textContent = "送っています…";
    Promise.all(files.map(function (x) { return shrink(x.file); })).then(function (shots) {
      if (shots.length) row.shots = shots;
      return fetch(c.gas, { method: "POST", body: JSON.stringify(row) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.error) throw new Error(j.error);
      var box = form.closest(".box");
      box.innerHTML = '<button class="x" data-close aria-label="閉じる"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h3>送信しました</h3><p>' + (kind === "contact" ? "返事まで少し待ってください。" : "ありがとうございます。いただいた内容は、これからの更新に使います。") + '</p><div class="two"><button class="btn" data-close>閉じる</button></div>';
      box.querySelector(".btn").focus();
    }).catch(function (e) { said.className = "said bad"; said.textContent = e && e.message && !/fetch|JSON|Load/i.test(e.message) ? e.message : "送れませんでした。インターネットを確かめて、もう一度押してください。"; go.disabled = false; });
  }

  var pages = {
    // 最初の画面：主なゲームを、窓いっぱいの絵で並べる。3つをこえたら横に送る
    "": function () {
      return '<div class="panels" style="--n:' + Math.min(3, data.games.length) + '">' + data.games.map(function (g) {
        return '<a class="panel" href="#/game/' + g.id + '"' + paint(g) + '><img src="' + file(g, "hero.jpg") + '" alt=""><div><h1>' + esc(g.title) + "</h1><p>" + esc(g.kind) + '</p><span class="open">くわしく見る ›</span></div></a>';
      }).join("") + "</div>" + (data.games.length > 1 ? '<button class="side-go' + (data.games.length > 3 ? "" : " few") + '" data-side="-1" aria-label="前のゲーム">‹</button><button class="side-go next' + (data.games.length > 3 ? "" : " few") + '" data-side="1" aria-label="次のゲーム">›</button>' +
        '<div class="pdots" aria-label="ゲームの切りかえ">' + data.games.map(function (g, i) { return '<button data-pdot="' + i + '" class="' + (i ? "" : "on") + '" aria-label="' + esc(g.title) + '（' + (i + 1) + "/" + data.games.length + '）"></button>'; }).join("") + "</div>" : "");
    },
    game: function (id) {
      var g = game(id); if (!g) return '<p class="empty">そのゲームは見つかりません。<a class="more" href="#/">ゲームの一覧へ</a></p>';
      var pics = [["hero.jpg", g.title]].concat(g.shots); shot = Math.min(shot, pics.length - 1);
      return '<a class="back" href="#/">ゲームの一覧へもどる</a><div' + paint(g) + '><div class="top"><img src="' + file(g, "icon.png") + '" alt=""><div><h1>' + esc(g.title) + '</h1><span class="kind">' + esc(g.kind) + '</span></div></div><div class="detail"><div><img class="big" id="big" src="' + file(g, pics[shot][0]) + '" alt="' + esc(pics[shot][1]) + '"><p class="cap" id="cap">' + esc(pics[shot][1]) + '</p><div class="strip">' + pics.map(function (p, i) { return '<button data-shot="' + i + '" class="' + (i === shot ? "on" : "") + '" aria-label="' + esc(p[1]) + '"><img src="' + file(g, p[0]) + '" alt=""></button>'; }).join("") + '</div></div><aside class="buy"><img src="' + file(g, "thumb.jpg") + '" alt="">' + slot(g) + '<div class="in"><p>' + esc(g.lead) + "</p><dl><dt>新しい版</dt><dd>" + esc(g.latest.version) + "</dd><dt>出した日</dt><dd>" + day(g.latest.date) + "</dd><dt>作成者</dt><dd>RIU</dd></dl></div></aside></div>" +
        '<section class="block points">' + g.points.map(function (p) { return "<div><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></div>"; }).join("") + "</section>" +
        (g.friends && g.friends.length ? '<section class="block"><h2>友だちと遊ぶには</h2><ol class="steps">' + g.friends.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ol></section>" : "") +
        '<section class="block"><h2>更新</h2>' + g.updates.map(function (u) { return update(g, u); }).join("") + "</section></div>" + progress(g) +
        '<section class="block"><h2>操作</h2><div class="keys">' + g.keys.map(function (k) { return "<div><kbd>" + esc(k[0]) + "</kbd><span>" + esc(k[1]) + "</span></div>"; }).join("") + '</div></section><section class="block half"><div><h2>必要なもの</h2><dl>' + g.needs.map(function (n) { return "<dt>" + esc(n[0]) + "</dt><dd>" + esc(n[1]) + "</dd>"; }).join("") + "</dl></div></section>";
    },
    // ヘルプ：よくある質問（押すと答えが開く）と、お問い合わせ
    help: function () {
      return '<h1 class="title">ヘルプ</h1><p class="text">よくある質問です。質問を押すと、答えが開きます。</p><div class="qa help-list">' +
        data.help.map(function (q) { return "<details><summary>" + esc(q[0]) + "</summary><p>" + esc(q[1]) + "</p></details>"; }).join("") + "</div>" +
        '<section class="ask-card"><div><h2>解決しないときは</h2><p class="text">お問い合わせから送ってください。入れてもらったメールアドレスに、返事をします。</p></div><div class="two"><button class="btn quiet" data-fb>フィードバックを送信</button><button class="btn" data-ask>お問い合わせ</button></div></section>';
    },
    // アカウント（ログイン・フレンド）と、ランチャーの Google ログインの中つぎ。中身は account.js
    account: function () { return window.RIUSiteAccount ? window.RIUSiteAccount.page() : '<p class="empty">読みこんでいます…</p>'; },
    link: function () { return window.RIUSiteAccount ? window.RIUSiteAccount.page() : '<p class="empty">読みこんでいます…</p>'; },
    updates: function () {
      var all = []; data.games.forEach(function (g) { g.updates.forEach(function (u) { all.push([g, u]); }); });
      all.sort(function (a, b) { return a[1].date < b[1].date ? 1 : -1; });
      return '<h1 class="title">更新</h1><p class="text">ゲームの新しい版で変わったこと。</p>' + all.map(function (x) { return update(x[0], x[1], true); }).join("");
    },
    diary: function () {
      return '<h1 class="title">制作日誌</h1><p class="text">作っている途中の記録。</p>' + data.diary.map(function (d) { var g = game(d.game); return '<article class="diary">' + day(d.date) + "<div><h3>" + esc(d.title) + '</h3><p class="text">' + esc(d.text) + '</p><a class="kind" href="#/game/' + g.id + '">' + esc(g.title) + "</a></div>" + (d.image ? '<img src="' + file(g, d.image) + '" alt="" loading="lazy">' : "") + "</article>"; }).join("");
    }
  };

  function route() { return location.hash.replace(/^#\/?/, "").split("?")[0].split("/"); }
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
    if (e.target.closest("[data-ask]")) ask();
    if (e.target.closest("[data-fb]")) feedback();
    if (side) {
      var row = document.querySelector(".panels"), w = row.firstChild.offsetWidth, n = row.children.length;
      if (Math.round(row.clientWidth / w) <= 1) { var at = (Math.round(row.scrollLeft / w) + +side.dataset.side + n) % n; row.scrollTo({ left: at * w, behavior: "smooth" }); } // 1つずつ見せるとき（スマホ）は、さいごの次は最初にもどる
      else row.scrollBy({ left: side.dataset.side * w, behavior: "smooth" });
    }
    var pd = e.target.closest("[data-pdot]"); if (pd) { var rw = document.querySelector(".panels"); rw.scrollTo({ left: pd.dataset.pdot * rw.firstChild.offsetWidth, behavior: "smooth" }); }
    if (s) {
      shot = +s.dataset.shot; var g = game(route()[1]), p = shot ? g.shots[shot - 1] : ["hero.jpg", g.title], big = document.getElementById("big");
      big.src = file(g, p[0]); big.alt = p[1]; document.getElementById("cap").textContent = p[1];
      [].forEach.call(document.querySelectorAll("[data-shot]"), function (x) { x.className = x === s ? "on" : ""; });
    }
  });
  document.addEventListener("submit", function (e) { var f = e.target.closest("[data-form]"); if (f) { e.preventDefault(); send(f); } });
  window.addEventListener("hashchange", function () { shot = 0; draw(); });

  function load() { return fetch("data/games.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (d) { data = d; window.RIUSiteData = d; window.dispatchEvent(new Event("riu-data")); }); }
  load().then(function () { draw(); foot(); window.TTAnnounce.checkAndShow(); }).catch(function () { page.innerHTML = '<p class="empty">読みこめませんでした。インターネットを確かめて、もう一度開いてください。</p>'; });

  // 最初の画面を横に送ったとき、いま何枚目かを点で知らせる（スクロールは泡立たないので、捕まえる側で受ける）
  document.addEventListener("scroll", function (e) {
    var row = e.target; if (!row || !row.classList || !row.classList.contains("panels")) return;
    var at = Math.round(row.scrollLeft / row.firstChild.offsetWidth);
    [].forEach.call(document.querySelectorAll("[data-pdot]"), function (d, i) { d.className = i === at ? "on" : ""; });
  }, true);
})();
