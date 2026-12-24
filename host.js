(function () {
  "use strict";
  var API = window.DareesAPI, CFG = window.DAREES || {}, STORE = "darees-host-key";
  var $ = function (id) { return document.getElementById(id); };
  var key = "", guests = [], filter = "", loaded = false, loading = 0, version = 0, editing = null, deleting = null, toastTimer, fresh = {};
  var IS = { yes: function (g) { return g.status === "yes"; }, no: function (g) { return g.status === "no"; }, wait: function (g) { return !g.status; } };
  var WORD = { yes: "Coming", no: "Not coming", wait: "No reply yet" };

  /* ---------- small helpers ---------- */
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
  /* every invitation is for one man */
  function check(name, phone) {
    var g = { name: String(name || "").trim().replace(/\s+/g, " "), phone: String(phone || "").trim(), men: 1, women: 0 };
    var errors = [];
    if (!g.name) errors.push("Name is missing");
    if (g.name.length > 80) errors.push("Name is too long");
    var p = normalisePhone(g.phone);
    if (p.error) errors.push(g.phone ? p.error : "Phone number is missing"); else g.phone = p.phone;
    return { guest: g, errors: errors };
  }


  /* ---------- load: the list refreshes by itself every 10 seconds ---------- */
  function stop() {
    key = ""; guests = []; version++;
    try { localStorage.removeItem(STORE); } catch (_) { /* private browsing */ }
    $("app").hidden = true; $("nokey").hidden = false;
  }
  async function load(force) {
    if (!key || (loading && !force)) return;
    var v = version; loading++;
    try {
      var list = await API.hostList(key);
      if (v !== version) return; // something was saved meanwhile, so this copy is old
      var old = {}, news = []; guests.forEach(function (g) { old[g.id] = g; });
      if (loaded) list.forEach(function (g) { var o = old[g.id]; if (o && g.status && (o.status !== g.status || o.updatedAt !== g.updatedAt)) { news.push(g); fresh[g.id] = Date.now(); } });
      var changed = !loaded || JSON.stringify(list) !== JSON.stringify(guests);
      guests = list; loaded = true; $("problem").hidden = true;
      if (changed) render();
      if (news.length === 1) toast(news[0].name + (news[0].status === "yes" ? " is coming" : " can\u2019t come"));
      else if (news.length) toast(news.length + " new replies");
    } catch (err) {
      if (v !== version) return;
      if (err.code === "auth") return stop();
      $("problem").hidden = false; $("problem").querySelector("p").textContent = err.message; $("loading").hidden = true;
    } finally { loading--; }
  }
  $("problem").querySelector("button").addEventListener("click", function () { load(true); });
  setInterval(function () { if (!document.hidden) load(); }, 10000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });

  /** Runs a save. Shows any problem in errBox, or as a toast. Returns the result, or null if it failed. */
  async function save(work, errBox, button) {
    var label = button && button.textContent;
    if (button) { button.disabled = true; button.textContent = "Saving\u2026"; }
    if (errBox) errBox.textContent = "";
    version++;
    try { var out = await work(key); version++; return { value: out }; }
    catch (err) {
      version++;
      if (err.code === "auth") { stop(); return null; }
      var unsure = err.code === "timeout" || err.code === "network" || err.code === "server";
      var text = unsure ? "We could not confirm that this was saved. Check the list before trying again." : err.message;
      if (errBox) errBox.textContent = text; else toast(text);
      load(true); return null;
    } finally { if (button) { button.disabled = false; button.textContent = label; } }
  }
  function swap(g) { guests = guests.map(function (x) { return x.id === g.id ? g : x; }); render(); }

  /* ---------- WhatsApp: opens this phone's own WhatsApp with the message ready ---------- */
  function waLink(a, g) {
    a.href = "https://wa.me/" + g.phone + "?text=" + encodeURIComponent(messageFor(g));
    a.target = "_blank"; a.rel = "noopener noreferrer";
    a.onclick = async function () { var r = await save(function (k) { return API.hostUpdate(k, g.id, { sentAt: true }); }); if (r) swap(r.value); };
  }

  /* ---------- draw ---------- */
  function render() {
    ["yes", "no", "wait"].forEach(function (k) {
      $("n-" + k).textContent = guests.filter(IS[k]).length;
      $("t-" + k).setAttribute("aria-pressed", String(filter === k));
    });
    var unsent = guests.filter(function (g) { return !g.sentAt && g.phone; }), next = unsent[0];
    $("nextBox").hidden = !next;
    if (next) { waLink($("next"), next); $("nextName").textContent = next.name; $("nextLeft").textContent = unsent.length === 1 ? "Last one. WhatsApp opens with the message ready, just press send." : unsent.length + " left to send. WhatsApp opens with the message ready, just press send."; }
    var list = guests.filter(filter ? IS[filter] : function () { return true; });
    $("listTitle").textContent = (filter ? WORD[filter] : "All guests") + " (" + list.length + ")";
    $("showAll").hidden = !filter;
    $("loading").hidden = loaded; $("empty").hidden = !loaded || list.length > 0;
    $("empty").textContent = guests.length ? "Nobody here yet." : "No guests yet. Add the first one above.";
    $("csvBtn").hidden = !guests.length;
    var open = document.querySelector("details[open]"), openId = open && open.closest("li").dataset.id;
    $("cards").replaceChildren.apply($("cards"), list.map(function (g) { return card(g, openId === g.id); }));
  }
  function card(g, open) {
    var st = g.status || "wait", li = el("li", "guest " + st + (Date.now() - (fresh[g.id] || 0) < 20000 ? " new" : "")); li.dataset.id = g.id;
    var top = el("div", "row"), who = el("div", "who"), nm = el("h3", "", g.name); nm.dir = "auto";
    who.append(nm, el("p", "", g.status ? "Replied " + when(g.updatedAt) : g.sentAt ? "Invited " + when(g.sentAt) : "Not invited yet"));
    var s = el("span", "status"); s.append(icon(st === "yes" ? "check" : st === "no" ? "close" : "clock"), WORD[st]);
    top.append(who, s); li.append(top);
    if (g.message) { var m = el("p", "note", g.message); m.dir = "auto"; li.append(m); }
    var acts = el("div", "acts"), a = el("a", "btn" + (g.sentAt ? "" : " primary"));
    if (g.phone) { waLink(a, g); a.append(icon("chat"), g.sentAt ? "Send again" : "Send on WhatsApp"); }
    else { a = el("button", "btn", "Add number"); a.type = "button"; a.onclick = function () { openGuest(g); }; }
    var d = el("details"), sum = el("summary", "btn", "More"), menu = el("div", "menu"); d.open = !!open; sum.setAttribute("aria-label", "More for " + g.name);
    [["Copy link", function () { copy(linkFor(g)); }], ["Edit", function () { openGuest(g); }], ["Delete", function () { openDelete(g); }]].forEach(function (x) { var b = el("button", "", x[0]); b.type = "button"; b.onclick = function () { d.open = false; x[1](); }; menu.append(b); });
    d.append(sum, menu); acts.append(a, d); li.append(acts);
    return li;
  }
  document.addEventListener("click", function (e) { document.querySelectorAll("details[open]").forEach(function (d) { if (!d.contains(e.target)) d.open = false; }); });
  ["yes", "no", "wait"].forEach(function (k) { $("t-" + k).onclick = function () { filter = filter === k ? "" : k; render(); }; });
  $("showAll").onclick = function () { filter = ""; render(); };

  /* ---------- add one ---------- */
  document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", function () { b.closest("dialog").close(); }); });
  /* two columns: name beside number. A new empty row appears as the last one is filled. */
  function addRow() {
    var r = el("div", "g-row"), n = el("input"), p = el("input"), w = el("p", "why"), no = $("grid").children.length + 1;
    n.maxLength = 80; n.dir = "auto"; n.setAttribute("aria-label", "Name, row " + no); n.enterKeyHint = "next";
    p.type = "tel"; p.inputMode = "tel"; p.placeholder = "05x xxx xxxx"; p.setAttribute("aria-label", "WhatsApp number, row " + no); p.enterKeyHint = "next";
    r.append(n, p, w); $("grid").append(r); return r;
  }
  function cells() { return Array.prototype.slice.call($("grid").querySelectorAll(".g-row")).map(function (r) { return { r: r, n: r.children[0], p: r.children[1], w: r.children[2] }; }); }
  function tidyGrid() {
    var c = cells(), last = c[c.length - 1];
    if (!last || last.n.value.trim() || last.p.value.trim()) addRow();
    var k = cells().filter(function (x) { return x.n.value.trim() || x.p.value.trim(); }).length;
    if (!$("aSave").disabled) $("aSave").textContent = k > 1 ? "Add " + k + " guests" : "Add guest" + (k ? "" : "s");
  }
  function clearGrid() { $("grid").replaceChildren(); addRow(); addRow(); addRow(); $("aSave").textContent = "Add guests"; }
  $("grid").addEventListener("input", function (e) { var r = e.target.closest(".g-row"); r.classList.remove("bad"); r.children[2].textContent = ""; $("aError").textContent = ""; tidyGrid(); });
  $("grid").addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return; e.preventDefault(); tidyGrid();
    var all = Array.prototype.slice.call($("grid").querySelectorAll("input")), i = all.indexOf(e.target); if (all[i + 1]) all[i + 1].focus();
  });
  /* columns copied from Excel or Google Sheets fall into the right boxes */
  $("grid").addEventListener("paste", function (e) {
    var text = (e.clipboardData || window.clipboardData).getData("text"); if (!/[\t\n]/.test(text.trim())) return;
    e.preventDefault();
    var lines = text.replace(/\r/g, "").split("\n").filter(function (l) { return l.trim(); }).slice(0, 300).map(function (l) { return l.split("\t").map(function (s) { return s.trim().replace(/^"(.*)"$/, "$1"); }); });
    if (/^(guest )?names?$/i.test(lines[0][0]) && lines.length > 1) lines.shift(); // heading row
    var at = cells().findIndex(function (c) { return c.r.contains(e.target); }), second = e.target.type === "tel";
    lines.forEach(function (l, i) {
      while (cells().length <= at + i) addRow();
      var c = cells()[at + i]; if (second) c.p.value = l[0]; else { c.n.value = l[0]; if (l.length > 1) c.p.value = l[1]; }
    });
    tidyGrid();
  });
  $("addForm").addEventListener("submit", async function (e) {
    e.preventDefault(); if ($("aSave").disabled) return;
    $("aError").textContent = "";
    var seen = {}, list = [], first = null; guests.forEach(function (g) { if (g.phone) seen[g.phone] = g.name; });
    cells().forEach(function (c) {
      c.r.classList.remove("bad"); c.w.textContent = "";
      if (!c.n.value.trim() && !c.p.value.trim()) return;
      var k = check(c.n.value, c.p.value), why = k.errors.join(". ");
      if (!why && seen[k.guest.phone]) why = "This number is already used for " + seen[k.guest.phone];
      if (why) { c.r.classList.add("bad"); c.w.textContent = why; first = first || (/^Name/.test(why) ? c.n : c.p); return; }
      seen[k.guest.phone] = k.guest.name; list.push(k.guest);
    });
    if (first) { $("aError").textContent = "Please fix the red rows. Nothing has been added yet."; first.focus(); return; }
    if (!list.length) { $("aError").textContent = "Please write a name and a number first."; cells()[0].n.focus(); return; }
    if (list.length > 300) { $("aError").textContent = "Please add at most 300 guests at a time."; return; }
    var r = await save(function (k) { return API.hostAdd(k, list); }, $("aError"), $("aSave"));
    if (!r) return;
    guests = guests.concat(r.value); render(); clearGrid(); toast(list.length === 1 ? list[0].name + " added" : list.length + " guests added");
  });
  clearGrid();
  function openGuest(g) {
    editing = g; $("gName").value = g.name; $("gPhone").value = g.phone ? "+" + g.phone : ""; $("gError").textContent = "";
    $("guestDlg").showModal(); $("gName").focus();
  }
  $("guestForm").addEventListener("submit", async function (e) {
    e.preventDefault(); if ($("gSave").disabled) return;
    var c = check($("gName").value, $("gPhone").value), was = editing;
    if (c.errors.length) { $("gError").textContent = c.errors.join(". ") + "."; return; }
    var r = await save(function (k) { return API.hostUpdate(k, was.id, { name: c.guest.name, phone: c.guest.phone }); }, $("gError"), $("gSave"));
    if (!r) return;
    $("guestDlg").close(); swap(r.value); toast("Changes saved");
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
    var lines = [["Name", "Phone", "Reply", "Message", "Replied at", "Sent at", "Link"]];
    guests.forEach(function (g) {
      lines.push([g.name, g.phone, g.status === "yes" ? "Coming" : g.status === "no" ? "Not coming" : "Waiting", g.message, when(g.updatedAt), when(g.sentAt), linkFor(g)]);
    });
    var blob = new Blob(["\ufeff" + lines.map(function (l) { return l.map(cell).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = el("a"); a.href = URL.createObjectURL(blob); a.download = "darees-guests.csv";
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });


  /* ---------- start ---------- */
  // The private host link carries the key after #k=. That part is never sent to the web server.
  function start() {
    var m = /^#k=([A-Za-z0-9]{12,64})$/.exec(location.hash);
    try { key = m ? m[1] : localStorage.getItem(STORE) || ""; if (key) localStorage.setItem(STORE, key); } catch (_) { key = m ? m[1] : ""; }
    if (!key) return stop();
    if (!m) history.replaceState(null, "", "#k=" + key); // so copying the address always copies the full link
    $("nokey").hidden = true; $("app").hidden = false; loaded = false; render(); load(true);
  }
  addEventListener("hashchange", start);
  start();
})();
