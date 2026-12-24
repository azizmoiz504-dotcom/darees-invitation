(function () {
  "use strict";
  var API = window.DareesAPI, CFG = window.DAREES || {}, KEY = "darees-host-key";
  var $ = function (id) { return document.getElementById(id); };
  var key = "", guests = [], filter = "all", loaded = false, loading = 0, version = 0, editing = null, deleting = null, rows = [], toastTimer;

  var FILTERS = [
    ["all", "All", function () { return true; }],
    ["yes", "Coming", function (g) { return g.status === "yes"; }],
    ["no", "Not coming", function (g) { return g.status === "no"; }],
    ["wait", "Waiting", function (g) { return !g.status; }],
    ["unsent", "Not sent", function (g) { return !g.sentAt; }]
  ];

  /* ---------- small helpers ---------- */
  function store(v) {
    try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (_) { /* private browsing */ }
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function icon(name) {
    var ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), u = document.createElementNS(ns, "use");
    u.setAttribute("href", "#i-" + name);
    s.setAttribute("aria-hidden", "true");
    s.appendChild(u);
    return s;
  }
  function toast(text) {
    $("toast").textContent = text;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $("toast").classList.remove("show"); }, 3500);
  }
  function people(men, women) {
    var out = [];
    if (men) out.push(men + (men === 1 ? " man" : " men"));
    if (women) out.push(women + (women === 1 ? " woman" : " women"));
    return out.join(", ") || "No one";
  }
  function when(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  }
  function linkFor(g) {
    var base = String(CFG.siteUrl || "").trim() || new URL("./", location.href.split(/[?#]/)[0]).href;
    return base.replace(/[?#].*$/, "") + "?g=" + encodeURIComponent(g.id);
  }
  function messageFor(g) {
    return String(CFG.whatsappMessage || "Salaam {name},\n\n{link}").replace(/\{(name|link)\}/g, function (_, k) {
      return k === "name" ? g.name : linkFor(g);
    });
  }
  function normalisePhone(raw) {
    var s = String(raw || "").trim();
    if (/[^\d\s+().\-\u00a0\u200e\u202a\u202c]/.test(s)) return { error: "Phone number has letters or symbols" };
    var d = s.replace(/\D/g, "").replace(/^00/, "");
    if (/^05\d{8}$/.test(d)) d = "971" + d.slice(1);
    else if (/^5\d{8}$/.test(d)) d = "971" + d;
    else if (/^97105\d{8}$/.test(d)) d = "971" + d.slice(4);
    if (d.length < 8) return { error: "Phone number is too short" };
    if (d.length > 15) return { error: "Phone number is too long" };
    if (d[0] === "0") return { error: "Add the country code to the phone number" };
    return { phone: d };
  }
  function check(name, phone, men, women) {
    var g = { name: String(name || "").trim().replace(/\s+/g, " "), phone: String(phone || "").trim(), men: String(men || "").trim() || "0", women: String(women || "").trim() || "0" };
    var errors = [];
    if (!g.name) errors.push("Name is missing");
    if (g.name.length > 80) errors.push("Name is too long");
    var p = normalisePhone(g.phone);
    if (p.error) errors.push(g.phone ? p.error : "Phone number is missing"); else g.phone = p.phone;
    if (!/^\d+$/.test(g.men) || !/^\d+$/.test(g.women)) errors.push("Men and women must be whole numbers");
    else {
      g.men = +g.men; g.women = +g.women;
      if (g.men > 50 || g.women > 50) errors.push("At most 50 men and 50 women");
      else if (g.men + g.women < 1) errors.push("Invite at least one person");
    }
    return { guest: g, errors: errors };
  }

  /* ---------- sign in ---------- */
  function showLogin(message) {
    key = ""; guests = []; loaded = false; version++;
    store("");
    document.querySelectorAll("dialog[open]").forEach(function (d) { d.close(); });
    $("cards").replaceChildren();
    $("app").hidden = true; $("login").hidden = false;
    $("loginError").textContent = message || "";
    $("keyInput").value = "";
    $("keyInput").focus();
  }
  function showApp() {
    $("login").hidden = true; $("app").hidden = false;
    $("demoNote").hidden = !API.demo;
  }
  $("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var k = $("keyInput").value.trim(), b = e.target.querySelector("button");
    if (!k) { $("loginError").textContent = "Please enter the host key."; $("keyInput").focus(); return; }
    b.disabled = true; b.textContent = "Opening\u2026"; $("loginError").textContent = "";
    try {
      guests = await API.hostList(k);
      key = k; store(k); loaded = true;
      $("keyInput").value = "";
      showApp(); render(); stamp();
    } catch (err) {
      $("loginError").textContent = err.message;
      $("keyInput").focus();
    } finally { b.disabled = false; b.textContent = "Open guest list"; }
  });
  $("lockBtn").addEventListener("click", function () { showLogin(); });

  /* ---------- load ---------- */
  function stamp() {
    $("updated").textContent = "Updated " + new Date().toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
  }
  async function load(manual) {
    if (!key || (loading && !manual)) return;
    var v = version;
    loading++;
    if (manual) $("refreshBtn").classList.add("busy");
    try {
      var list = await API.hostList(key);
      if (v !== version) return; // something was saved meanwhile, so this copy is old
      var changed = !loaded || JSON.stringify(list) !== JSON.stringify(guests);
      guests = list; loaded = true;
      $("problem").hidden = true;
      if (changed) render();
      stamp();
      if (manual === "button") toast("Guest list is up to date");
    } catch (err) {
      if (v !== version) return;
      if (err.code === "auth") return showLogin("That host key no longer works. Please enter the new one.");
      $("problem").hidden = false;
      $("problem").querySelector("p").textContent = err.message;
      $("loading").hidden = true;
    } finally { loading--; if (!loading) $("refreshBtn").classList.remove("busy"); }
  }
  $("refreshBtn").addEventListener("click", function () { load("button"); });
  $("problem").querySelector("button").addEventListener("click", function () { load("button"); });
  setInterval(function () { if (!document.hidden) load(); }, 10000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });

  /** Runs a save. Shows any problem in errBox, or as a toast. Returns the result, or null if it failed. */
  async function save(work, errBox, button) {
    var k = key, label = button && button.textContent;
    if (button) { button.disabled = true; button.textContent = "Saving\u2026"; }
    if (errBox) errBox.textContent = "";
    version++;
    try {
      var out = await work(k);
      version++;
      return key === k ? { value: out } : null;
    } catch (err) {
      version++;
      if (key !== k) return null;
      if (err.code === "auth") { showLogin("That host key no longer works. Please enter the new one."); return null; }
      var unsure = err.code === "timeout" || err.code === "network" || err.code === "server";
      var text = unsure ? "We could not confirm that this was saved. Check the list before trying again." : err.message;
      if (errBox) errBox.textContent = text; else toast(text);
      load(true);
      return null;
    } finally { if (button) { button.disabled = false; button.textContent = label; } }
  }
  function swap(g) { guests = guests.map(function (x) { return x.id === g.id ? g : x; }); render(); }

  /* ---------- draw ---------- */
  function render() {
    var sum = function (f) { return guests.reduce(function (n, g) { return n + f(g); }, 0); };
    var yes = guests.filter(FILTERS[1][2]);
    $("tMen").textContent = yes.reduce(function (n, g) { return n + g.menComing; }, 0);
    $("tWomen").textContent = yes.reduce(function (n, g) { return n + g.womenComing; }, 0);
    $("tMenInv").textContent = sum(function (g) { return g.men; });
    $("tWomenInv").textContent = sum(function (g) { return g.women; });
    $("tYes").textContent = yes.length;
    $("tNo").textContent = guests.filter(FILTERS[2][2]).length;
    $("tWait").textContent = guests.filter(FILTERS[3][2]).length;
    FILTERS.forEach(function (f) {
      var c = $("chip-" + f[0]);
      c.setAttribute("aria-pressed", String(filter === f[0]));
      c.lastChild.textContent = guests.filter(f[2]).length;
    });
    $("csvBtn").disabled = !guests.length;
    $("loading").hidden = loaded;

    var q = $("search").value.trim().toLowerCase(), digits = /^[\d\s+()\-]+$/.test(q) ? q.replace(/\D/g, "").replace(/^0+/, "") : "";
    var test = FILTERS.find(function (f) { return f[0] === filter; })[2];
    var shown = guests.filter(function (g) {
      return test(g) && (!q || g.name.toLowerCase().includes(q) || (digits && g.phone.includes(digits)));
    });
    $("empty").hidden = !loaded || shown.length > 0;
    $("empty").querySelector("h2").textContent = guests.length ? "No guests here" : "Your guest list is empty";
    $("empty").querySelector("p").textContent = guests.length ? "Try another search or choose All." : "Add a guest or paste a list to begin.";

    // Keep keyboard focus on the same button when the cards are redrawn.
    var a = document.activeElement, spot = a && a.closest && a.closest(".card") ? [a.closest(".card").dataset.id, a.dataset.act] : null;
    $("cards").replaceChildren.apply($("cards"), shown.map(card));
    if (spot) {
      var c = Array.from($("cards").children).find(function (n) { return n.dataset.id === spot[0]; });
      var b = c && c.querySelector('[data-act="' + spot[1] + '"]');
      if (b) b.focus({ preventScroll: true });
    }
  }
  function action(cls, act, ic, text, name, fn) {
    var b = el("button", "btn " + cls);
    b.type = "button"; b.dataset.act = act;
    b.append(icon(ic), text);
    b.setAttribute("aria-label", text + ", " + name);
    b.addEventListener("click", fn);
    return b;
  }
  function card(g) {
    var li = el("li", "card"); li.dataset.id = g.id;
    var top = el("div", "card-top"), who = el("div");
    who.append(el("h3", "", g.name), el("p", "phone", g.phone ? "+" + g.phone : "No number"));
    var st = el("span", "status " + (g.status || "wait"));
    st.append(icon(g.status === "yes" ? "check" : g.status === "no" ? "close" : "clock"), g.status === "yes" ? "Coming" : g.status === "no" ? "Not coming" : "Waiting");
    top.append(who, st);
    var dl = el("dl", "facts");
    var fact = function (k, v) { dl.append(el("dt", "", k), el("dd", "", v)); };
    fact("Invited", people(g.men, g.women));
    if (g.status === "yes") fact("Coming", people(g.menComing, g.womenComing));
    if (g.status && g.updatedAt) fact("Replied", when(g.updatedAt));
    fact("Invitation", g.sentAt ? "Sent " + when(g.sentAt) : "Not sent");
    li.append(top, dl);
    if (g.message) li.append(el("p", "note", g.message));

    var acts = el("div", "card-actions"), send;
    if (g.phone) {
      send = el("a", "btn send" + (g.sentAt ? "" : " primary"));
      send.href = "https://wa.me/" + g.phone + "?text=" + encodeURIComponent(messageFor(g));
      send.target = "_blank"; send.rel = "noopener noreferrer"; send.dataset.act = "send";
      send.append(icon("chat"), g.sentAt ? "Send again on WhatsApp" : "Send on WhatsApp");
      send.setAttribute("aria-label", (g.sentAt ? "Send again on WhatsApp" : "Send on WhatsApp") + ", " + g.name);
      send.addEventListener("click", async function () {
        var r = await save(function (k) { return API.hostUpdate(k, g.id, { sentAt: true }); });
        if (r) swap(r.value);
      });
    } else {
      send = action("send", "send", "plus", "Add WhatsApp number", g.name, function () { openGuest(g); });
    }
    acts.append(send,
      action("quiet", "copy", "link", "Copy link", g.name, function () { copy(linkFor(g)); }),
      action("quiet", "edit", "edit", "Edit", g.name, function () { openGuest(g); }),
      action("quiet del", "delete", "trash", "Delete", g.name, function () { openDelete(g); }));
    li.append(acts);
    return li;
  }
  async function copy(text) {
    var ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      var t = el("textarea"); t.value = text; t.className = "toast"; t.readOnly = true;
      document.body.append(t); t.style.visibility = "visible"; t.select();
      try { ok = document.execCommand("copy"); } catch (__) { /* not supported */ }
      t.remove();
    }
    toast(ok ? "Link copied" : "Could not copy the link");
  }

  FILTERS.forEach(function (f) {
    var b = el("button", "chip", f[1]);
    b.type = "button"; b.id = "chip-" + f[0];
    b.append(el("span", "", "0"));
    b.addEventListener("click", function () { filter = f[0]; render(); });
    $("chips").append(b);
  });
  $("search").addEventListener("input", render);

  /* ---------- add and edit ---------- */
  document.querySelectorAll("[data-close]").forEach(function (b) {
    b.addEventListener("click", function () { b.closest("dialog").close(); });
  });
  document.querySelectorAll("[data-step]").forEach(function (b) {
    b.addEventListener("click", function () {
      var i = b.parentElement.querySelector("input");
      i.value = Math.min(50, Math.max(0, (parseInt(i.value, 10) || 0) + Number(b.dataset.step)));
    });
  });
  function openGuest(g) {
    editing = g || null;
    $("guestTitle").textContent = g ? "Edit guest" : "Add a guest";
    $("gSave").textContent = g ? "Save changes" : "Add guest";
    $("gName").value = g ? g.name : "";
    $("gPhone").value = g && g.phone ? "+" + g.phone : "";
    $("gMen").value = g ? g.men : 1;
    $("gWomen").value = g ? g.women : 1;
    $("sentWrap").hidden = !g;
    $("gSent").checked = !!(g && g.sentAt);
    $("gError").textContent = "";
    $("guestDlg").showModal();
    $("gName").focus();
  }
  $("addBtn").addEventListener("click", function () { openGuest(); });
  $("guestForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    if ($("gSave").disabled) return;
    var c = check($("gName").value, $("gPhone").value, $("gMen").value, $("gWomen").value), was = editing;
    if (c.errors.length) { $("gError").textContent = c.errors.join(". ") + "."; return; }
    var patch = Object.assign({}, c.guest);
    if (was && $("gSent").checked !== !!was.sentAt) patch.sentAt = $("gSent").checked;
    var r = await save(function (k) { return was ? API.hostUpdate(k, was.id, patch) : API.hostAdd(k, [c.guest]); }, $("gError"), $("gSave"));
    if (!r) return;
    $("guestDlg").close();
    if (was) swap(r.value); else { guests = guests.concat(r.value); render(); }
    toast(was ? "Changes saved" : c.guest.name + " added");
  });

  /* ---------- paste a list ---------- */
  function parse(text) {
    var out = [];
    text.split(/\r\n|\r|\n/).forEach(function (line, i) {
      if (!line.trim()) return;
      var p = line.split(line.includes("\t") ? "\t" : ",").map(function (s) { return s.trim().replace(/^"(.*)"$/, "$1"); });
      if (!out.length && /^(guest )?name$/i.test(p[0])) return; // heading row
      while (p.length > 4 && !p[p.length - 1]) p.pop();
      if (p.length > 4) p = [p.slice(0, -3).join(", ")].concat(p.slice(-3)); // a comma inside the name
      var c = check(p[0], p[1], p[2], p[3]);
      c.line = i + 1;
      out.push(c);
    });
    var seen = new Set(guests.map(function (g) { return g.phone; }).filter(Boolean));
    out.forEach(function (c) {
      if (c.errors.length) return;
      c.same = seen.has(c.guest.phone);
      seen.add(c.guest.phone);
    });
    return out;
  }
  function preview() {
    rows = parse($("pasteText").value);
    var bad = rows.filter(function (r) { return r.errors.length; }).length, n = rows.length;
    $("previewWrap").hidden = !n;
    $("preview").replaceChildren.apply($("preview"), rows.map(function (r) {
      var tr = el("tr", r.errors.length ? "bad" : ""), name = el("td", "", r.guest.name || "\u2013");
      name.append(el("span", "small-phone", r.guest.phone));
      if (r.errors.length) name.append(el("span", "why", r.errors.join(". ")));
      else if (r.same) name.append(el("span", "same", "Number already used"));
      tr.append(el("td", "", r.line), name, el("td", "", r.guest.phone || "\u2013"), el("td", "", r.guest.men), el("td", "", r.guest.women));
      return tr;
    }));
    $("pasteSummary").textContent = !n ? "" : bad ? bad + (bad === 1 ? " line needs" : " lines need") + " fixing before you can add the list." : n + (n === 1 ? " guest" : " guests") + " ready to add.";
    $("pasteError").textContent = n > 300 ? "Please add at most 300 guests at a time." : "";
    $("pasteSave").disabled = !n || bad > 0 || n > 300;
    $("pasteSave").textContent = n && !bad ? "Add " + n + (n === 1 ? " guest" : " guests") : "Add guests";
  }
  $("pasteText").addEventListener("input", preview);
  $("pasteBtn").addEventListener("click", function () { $("pasteText").value = ""; preview(); $("pasteDlg").showModal(); $("pasteText").focus(); });
  $("pasteForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    preview();
    if ($("pasteSave").disabled) return;
    var list = rows.map(function (r) { return r.guest; });
    $("pasteText").readOnly = true;
    var r = await save(function (k) { return API.hostAdd(k, list); }, $("pasteError"), $("pasteSave"));
    $("pasteText").readOnly = false;
    if (!r) return;
    $("pasteDlg").close();
    guests = guests.concat(r.value); render();
    toast(list.length + (list.length === 1 ? " guest added" : " guests added"));
  });

  /* ---------- delete ---------- */
  function openDelete(g) {
    deleting = g;
    $("delText").textContent = g.name + " will be removed and their link will stop working. This cannot be undone.";
    $("delError").textContent = "";
    $("delDlg").showModal();
  }
  $("delForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var g = deleting;
    if (!g || $("delYes").disabled) return;
    var r = await save(function (k) { return API.hostDelete(k, g.id); }, $("delError"), $("delYes"));
    if (!r) return;
    $("delDlg").close();
    guests = guests.filter(function (x) { return x.id !== g.id; });
    render();
    toast(g.name + " deleted");
  });

  /* ---------- download ---------- */
  $("csvBtn").addEventListener("click", function () {
    var cell = function (v) {
      v = String(v == null ? "" : v);
      if (/^\s*[=+\-@]/.test(v)) v = "'" + v; // never runs as a formula in Excel
      return '"' + v.replace(/"/g, '""') + '"';
    };
    var lines = [["Name", "Phone", "Men invited", "Women invited", "Reply", "Men coming", "Women coming", "Message", "Replied at", "Sent at", "Link"]];
    guests.forEach(function (g) {
      lines.push([g.name, g.phone, g.men, g.women, g.status === "yes" ? "Coming" : g.status === "no" ? "Not coming" : "Waiting", g.menComing, g.womenComing, g.message, when(g.updatedAt), when(g.sentAt), linkFor(g)]);
    });
    var blob = new Blob(["\ufeff" + lines.map(function (l) { return l.map(cell).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = el("a"); a.href = URL.createObjectURL(blob); a.download = "darees-guests.csv";
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });

  /* ---------- start ---------- */
  try { key = localStorage.getItem(KEY) || ""; } catch (_) { key = ""; }
  // The private host link carries the key after #k=. That part is never sent to the web server.
  var linkKey = /^#k=([A-Za-z0-9]{12,64})$/.exec(location.hash);
  if (linkKey) {
    key = linkKey[1];
    try { localStorage.setItem(KEY, key); } catch (_) { /* private browsing */ }
    history.replaceState(null, "", location.pathname + location.search);
  }
  if (key) { showApp(); render(); load(); } else showLogin();
})();
