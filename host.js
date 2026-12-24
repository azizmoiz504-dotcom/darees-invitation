(function () {
  "use strict";
  var API = window.DareesAPI, CFG = window.DAREES || {}, STORE = "darees-host-key";
  var $ = function (id) { return document.getElementById(id); };
  var key = "", guests = [], filter = "", loaded = false, loading = 0, version = 0, editing = null, deleting = null, toastTimer, fresh = {};
  var HOSTS = CFG.hosts || [], host = "", group = "", messages = {}, lastSent = null, HOSTKEY = "darees-host-me", CACHE = "darees-host-list", ALL = "9"; // slot 9 keeps the default message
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
    /* his name travels in the link too, so the invitation can greet him at once */
    var n = btoa(String.fromCharCode.apply(null, new TextEncoder().encode(g.name))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return base.replace(/[?#].*$/, "") + "?g=" + encodeURIComponent(g.id) + "#n=" + n;
  }
  function messageFor(g) {
    return templateFor(g.host).replace(/\{(name|link)\}/g, function (_, k) {
      return k === "name" ? g.name : linkFor(g);
    });
  }
  function templateFor(h) {
    var t = String(messages[h] || messages[ALL] || CFG.whatsappMessage || "Salaam {name},\n\n{link}");
    return t.indexOf("{link}") < 0 ? t.trim() + "\n\n{link}" : t; // the link can never be forgotten
  }
  /* "Mustafa N." and "Mustafa K." when two hosts share a first name */
  function shortName(h) {
    var full = HOSTS[h - 1]; if (!full) return "No host yet";
    var p = full.split(" "), twin = HOSTS.filter(function (x) { return x.split(" ")[0] === p[0]; }).length > 1;
    return twin && p[1] ? p[0] + " " + p[1][0] + "." : p[0];
  }
  function mine() { return host ? guests.filter(function (g) { return g.host === host; }) : guests; }
  function groupsOf(list) {
    var seen = {}, out = [];
    list.forEach(function (g) { if (g.group && !seen[g.group.toLowerCase()]) { seen[g.group.toLowerCase()] = 1; out.push(g.group); } });
    return out.sort(function (a, b) { return a.localeCompare(b); });
  }
  /* "classmates" and "Classmates" stay one group */
  function tidyGroup(v, h) {
    v = String(v || "").trim().replace(/\s+/g, " ");
    return groupsOf(guests.filter(function (g) { return g.host === h; })).find(function (x) { return x.toLowerCase() === v.toLowerCase(); }) || v;
  }
  function inGroup(g) { return !group || (group === "-" ? !g.group : g.group.toLowerCase() === group.toLowerCase()); }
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
    try { localStorage.removeItem(STORE); localStorage.removeItem(CACHE); } catch (_) { /* private browsing */ }
    $("app").hidden = true; $("nokey").hidden = false;
  }
  async function load(force) {
    if (!key || (loading && !force)) return;
    var v = version; loading++;
    try {
      var got = await API.hostAll(key), list = got.guests.map(function (g) { g.host = g.host || ""; g.group = g.group || ""; return g; });
      if (v !== version) return; // something was saved meanwhile, so this copy is old
      var old = {}, news = []; guests.forEach(function (g) { old[g.id] = g; });
      if (loaded) list.forEach(function (g) { var o = old[g.id]; if (o && g.status && (o.status !== g.status || o.updatedAt !== g.updatedAt)) { news.push(g); fresh[g.id] = Date.now(); } });
      var changed = !loaded || JSON.stringify([list, got.messages]) !== JSON.stringify([guests, messages]);
      guests = list; messages = got.messages; loaded = true; $("problem").hidden = true;
      if (changed && !(document.activeElement && document.activeElement.className === "whose")) render(); else if (changed) loaded = true;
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
  /* words changed for one guest only; they last until the page is closed */
  var drafts = {};
  function textFor(g) { return drafts[g.id] != null ? drafts[g.id] : messageFor(g); }
  function waUrl(g) {
    var t = textFor(g).trim(), link = linkFor(g); if (t.indexOf("?g=" + g.id) < 0) t = (t + "\n\n" + link).trim(); // his link always goes with it
    return "https://wa.me/" + g.phone + "?text=" + encodeURIComponent(t);
  }
  function openSend(g) {
    $("sFor").textContent = g.name; $("sText").value = textFor(g);
    $("sText").oninput = function () { drafts[g.id] = $("sText").value; waLink($("sGo"), g, false); };
    $("sAll").textContent = host ? "Use these words for all my guests" : "Make these words the default for everyone";
    $("sAll").onclick = async function () { if (await useForAll(g, $("sText").value)) $("sText").value = textFor(g); };
    waLink($("sGo"), g, false); $("sendDlg").showModal(); $("sText").setSelectionRange(0, 0); $("sText").scrollTop = 0; $("sGo").focus();
  }
  function waLink(a, g, run) {
    a.href = waUrl(g);
    a.target = "_blank"; a.rel = "noopener noreferrer";
    a.onclick = async function () {
      if (dirty) saveMessage(); // the newest words are kept and used
      a.href = waUrl(g); if (!run) setTimeout(function () { $("sendDlg").close(); }, 0);
      if (run) lastSent = g.id;
      /* move to the next person at once; WhatsApp is already opening */
      var was = g.sentAt; g.sentAt = new Date().toISOString(); setTimeout(render, 0);
      var r = await save(function (k) { return API.hostUpdate(k, g.id, { sentAt: true }); }); if (r) swap(r.value); else { g.sentAt = was; render(); }
    };
  }

  /* ---------- draw ---------- */
  function pickRow(box, names, value, set, all, count) {
    box.replaceChildren(); box.hidden = !names.length; if (!names.length) return;
    [["", all]].concat(names.map(function (n) { return [n, n === "-" ? "No group" : n]; })).forEach(function (x) {
      if (x[1] == null) return;
      var b = el("button", "chip"), t = el("bdi", "", x[1]); b.type = "button"; b.append(t); if (count) b.append(el("span", "", count(x[0])));
      b.setAttribute("aria-pressed", String(value.toLowerCase() === x[0].toLowerCase())); b.onclick = function () { set(x[0]); }; box.append(b);
    });
  }
  function keep() { try { localStorage.setItem(CACHE, JSON.stringify({ k: key, g: guests, m: messages })); } catch (_) { /* private browsing */ } }
  function render() {
    if (loaded) keep();
    var own = mine(), gs = groupsOf(own), none = own.some(function (g) { return !g.group; }), names = gs.concat(gs.length && none ? ["-"] : []);
    if (group && names.map(function (n) { return n.toLowerCase(); }).indexOf(group.toLowerCase()) < 0) group = "";
    var setGroup = function (n) { group = n; render(); };
    var many = function (n) { return own.filter(function (g) { return !n || (n === "-" ? !g.group : g.group.toLowerCase() === n.toLowerCase()); }).length; };

    /* hosts */
    var tabs = [["", "Everyone"]].concat(HOSTS.map(function (_, i) { return [String(i + 1), shortName(i + 1)]; }));
    $("tabs").replaceChildren.apply($("tabs"), tabs.map(function (t) {
      var b = el("button", "tab", t[1]), n = t[0] ? guests.filter(function (g) { return g.host === t[0]; }).length : guests.length;
      b.type = "button"; b.append(el("small", "", n + (n === 1 ? " guest" : " guests"))); b.setAttribute("aria-pressed", String(host === t[0])); if (t[0]) b.title = HOSTS[t[0] - 1];
      b.onclick = function () { choose(t[0]); }; return b;
    }));
    $("start").hidden = !!host; $("addBox").hidden = $("sendBox").hidden = $("mNo").hidden = !host;

    /* the message: the default on Everyone, or a host's own */
    if (!dirty) $("mText").value = toWords(templateFor(host || ALL));
    $("mTitle").textContent = host ? "Your message to all your guests" : "Default message";
    var owners = HOSTS.map(function (_, i) { return String(i + 1); }).filter(function (h) { return messages[h]; }).map(shortName);
    $("mNote").textContent = host ? (messages[host] ? "You are using your own message." : "This is the default message. Change it only if you want your own words.")
      : "Every guest gets this message with his own name and link, so nothing needs typing." + (owners.length ? " " + owners.join(" and ") + (owners.length > 1 ? " have their own messages." : " has his own message.") : "");
    $("mView").textContent = toWords(templateFor(host || ALL)); $("mView").hidden = $("mChange").hidden = writing; $("msgForm").hidden = !writing;
    $("mChange").textContent = host ? "Change my message" : "Change the default message";
    $("mReset").textContent = host ? "Use the default" : "Use the first one"; $("mReset").hidden = !messages[host || ALL];

    ["yes", "no", "wait"].forEach(function (k) { $("n-" + k).textContent = own.filter(IS[k]).length; $("t-" + k).setAttribute("aria-pressed", String(filter === k)); });

    if (host) {
      /* 1: groups to reuse */
      pickRow($("groupPick"), gs, $("aGroup").value.trim(), function (n) { $("aGroup").value = n; render(); }, null);
      /* 3: send */
      pickRow($("sendPick"), names, group, setGroup, "All my guests", many);
      var set = own.filter(inGroup).filter(function (g) { return g.phone; }), left = set.filter(function (g) { return !g.sentAt; }), done = set.length - left.length, next = left[0];
      $("barFill").style.width = (set.length ? done / set.length * 100 : 0) + "%";
      $("sendState").textContent = !set.length ? "Add your guests first." : left.length ? done + " of " + set.length + " sent" : "All " + set.length + " sent. Well done!";
      $("next").hidden = !next; $("sendHow").hidden = !next;
      if (next) { waLink($("next"), next, true); $("nextName").textContent = $("nFor").textContent = next.name;
        if ($("nText").value !== textFor(next)) { $("nText").value = textFor(next); $("nText").scrollTop = 0; }
        $("nAll").onclick = function () { useForAll(next, $("nText").value); };
        $("nText").oninput = function () { drafts[next.id] = $("nText").value; waLink($("next"), next, true); };
      }
      $("nBox").hidden = !next;
      var u = lastSent && guests.find(function (g) { return g.id === lastSent && g.sentAt && g.host === host; });
      $("undo").hidden = !u; if (u) $("undo").textContent = "I didn\u2019t send it to " + u.name;
    }

    /* list */
    var list = own.filter(inGroup).filter(filter ? IS[filter] : function () { return true; });
    $("listTitle").textContent = (host ? "My guests" : "All guests") + (filter ? ": " + WORD[filter].toLowerCase() : "") + " (" + list.length + ")";
    $("showAll").hidden = !filter && !group;
    pickRow($("listPick"), host ? names : [], group, setGroup, "All", many);
    $("loading").hidden = loaded; $("empty").hidden = !loaded || list.length > 0;
    $("empty").textContent = own.length ? "Nobody here yet." : host ? "No guests yet. Add your first one above." : "No guests yet.";
    $("csvBtn").hidden = !own.length;
    var open = document.querySelector("#cards details[open]"), openId = open && open.closest("li").dataset.id;
    var parts = host ? names.map(function (n) { return [n === "-" ? "No group" : n, list.filter(function (g) { return n === "-" ? !g.group : g.group.toLowerCase() === n.toLowerCase(); })]; })
      : tabs.slice(1).concat([["", "No host yet"]]).map(function (t) { return [t[0] ? HOSTS[t[0] - 1] : t[1], list.filter(function (g) { return g.host === t[0]; })]; });
    if (host && !names.length) parts = [["", list]];
    $("cards").replaceChildren.apply($("cards"), parts.filter(function (p) { return p[1].length; }).map(function (p) {
      var s = el("div", "part"), ul = el("ul"); if (p[0]) { var h = el("h3", "part-title"); h.append(el("bdi", "", p[0]), el("span", "", p[1].length)); s.append(h); }
      ul.append.apply(ul, p[1].map(function (g) { return card(g, openId === g.id); })); s.append(ul); return s;
    }));
  }
  function choose(h) {
    if (dirty) saveMessage();
    writing = false; host = h; group = ""; filter = ""; lastSent = null; $("aGroup").value = "";
    try { localStorage.setItem(HOSTKEY, h); } catch (_) { /* private browsing */ }
    history.replaceState(null, "", "#k=" + key + (h ? "&h=" + h : "")); // each host can keep a link to their own page
    render();
  }

  /* ---------- each host's own message ---------- */
  /* people see plain words; the sheet keeps {name} and {link} */
  var dirty = false, writing = false;
  function toWords(t) { return t.replace(/\{name\}/g, "[guest name]").replace(/\{link\}/g, "[their link]"); }
  function toCode(t) { return t.replace(/\[\s*(?:the |his |my )?(?:guest'?s?|guest’s)?\s*name\s*\]/gi, "{name}").replace(/\[\s*(?:the |his |their |my )?(?:invitation )?link\s*\]/gi, "{link}").trim(); }
  function write(on) { writing = on; render(); if (on) { $("mText").focus(); $("mText").setSelectionRange(0, 0); $("mText").scrollTop = 0; } }
  $("mChange").addEventListener("click", function () { write(true); });
  $("mText").addEventListener("input", function () { dirty = true; $("mError").textContent = ""; });
  $("mReset").addEventListener("click", async function () {
    $("mText").value = toWords(host && messages[ALL] || CFG.whatsappMessage); dirty = true; if (await saveMessage()) { write(false); toast("Done"); }
  });
  /* words written for one guest become the message for all of them */
  async function useForAll(g, text) {
    $("mText").value = text.split(linkFor(g)).join("[their link]").split(g.name).join("[guest name]"); dirty = true;
    var was = drafts[g.id]; delete drafts[g.id]; var ok = await saveMessage();
    if (ok) toast(host ? "All your guests will get these words" : "This is now the default message"); else drafts[g.id] = was;
    return ok;
  }
  async function saveMessage() {
    var h = host || ALL, text = toCode($("mText").value), was = messages[h], base = host && messages[ALL] || CFG.whatsappMessage;
    if (text === base.trim()) text = ""; // same as the default: keep following it
    messages[h] = text; dirty = false;
    var r = await save(function (k) { return API.hostMessage(k, h, text); }, null, null);
    if (r) { messages = r.value; render(); return true; }
    if (was) messages[h] = was; else delete messages[h];
    if ((host || ALL) === h && !dirty) { $("mText").value = toWords(text || base); dirty = writing = true; render(); $("mError").textContent = "This message is not saved yet. Please press Save again."; }
    return false;
  }
  $("msgForm").addEventListener("submit", async function (e) {
    e.preventDefault(); if (!dirty) return write(false);
    $("mSave").disabled = true; var ok = await saveMessage(); $("mSave").disabled = false; if (ok) { write(false); toast("Message saved"); }
  });
  $("undo").addEventListener("click", async function () {
    var id = lastSent, r = await save(function (k) { return API.hostUpdate(k, id, { sentAt: false }); }); if (r) { lastSent = null; swap(r.value); }
  });
  function card(g, open) {
    var st = g.status || "wait", li = el("li", "guest " + st + (Date.now() - (fresh[g.id] || 0) < 20000 ? " new" : "")); li.dataset.id = g.id;
    var top = el("div", "row"), who = el("div", "who"), nm = el("h3", "", g.name); nm.dir = "auto";
    who.append(nm, el("p", "", g.status ? "Replied " + when(g.updatedAt) : g.sentAt ? "Invited " + when(g.sentAt) : "Not invited yet"));
    if (!host && g.group) who.append(el("p", "tag", g.group));
    var s = el("span", "status"); s.append(icon(st === "yes" ? "check" : st === "no" ? "close" : "clock"), WORD[st]);
    var x = el("button", "x"); x.type = "button"; x.append(icon("close")); x.setAttribute("aria-label", "Remove " + g.name); x.onclick = function () { openDelete(g); };
    top.append(who, s, x); li.append(top);
    if (!g.host) { // added before the lists were split: one tap puts him on the right list
      var w = el("select", "whose"); w.setAttribute("aria-label", "Whose guest is " + g.name + "?");
      ["Whose guest?"].concat(HOSTS).forEach(function (n, i) { var o = el("option", "", n); o.value = i || ""; w.append(o); });
      w.onchange = async function () { var h = w.value; if (!h) return; w.blur(); g.host = h; render(); var r = await save(function (k) { return API.hostUpdate(k, g.id, { host: h }); }); if (r) { swap(r.value); toast(g.name + " is on " + shortName(h) + "\u2019s list"); } };
      w.onblur = function () { setTimeout(render, 400); };
      li.append(w);
    }
    if (g.message) { var m = el("p", "note", g.message); m.dir = "auto"; li.append(m); }
    var acts = el("div", "acts"), a = el("button", "btn" + (g.sentAt ? "" : " primary")); a.type = "button";
    if (g.phone) { a.onclick = function () { openSend(g); }; a.append(icon("chat"), g.sentAt ? "Send again" : "Send on WhatsApp"); }
    else { a = el("button", "btn", "Add number"); a.type = "button"; a.onclick = function () { openGuest(g); }; }
    var d = el("details"), sum = el("summary", "btn", "More"), menu = el("div", "menu"); d.open = !!open; sum.setAttribute("aria-label", "More for " + g.name);
    [["Copy link", function () { copy(linkFor(g)); }], ["Edit", function () { openGuest(g); }], ["Delete", function () { openDelete(g); }]].forEach(function (x) { var b = el("button", "", x[0]); b.type = "button"; b.onclick = function () { d.open = false; x[1](); }; menu.append(b); });
    d.append(sum, menu); acts.append(a, d); li.append(acts);
    return li;
  }
  document.addEventListener("click", function (e) { document.querySelectorAll("details[open]").forEach(function (d) { if (!d.contains(e.target)) d.open = false; }); });
  ["yes", "no", "wait"].forEach(function (k) { $("t-" + k).onclick = function () { filter = filter === k ? "" : k; render(); }; });
  $("showAll").onclick = function () { filter = ""; group = ""; render(); };
  $("aGroup").addEventListener("input", render);

  /* ---------- add one ---------- */
  document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", function () { b.closest("dialog").close(); }); });
  /* two columns: name beside number. A new empty row appears as the last one is filled. */
  function addRow() {
    var r = el("div", "g-row"), n = el("input"), p = el("input"), w = el("p", "why"), no = $("grid").children.length + 1;
    n.maxLength = 80; n.dir = "auto"; n.setAttribute("aria-label", "Name, row " + no); n.enterKeyHint = "next";
    p.type = "tel"; p.inputMode = "tel"; p.placeholder = "05x xxx xxxx"; p.setAttribute("aria-label", "WhatsApp number, row " + no); p.enterKeyHint = "next";
    var x = el("button", "x"); x.type = "button"; x.append(icon("close")); x.setAttribute("aria-label", "Remove row " + no);
    x.onclick = function () { r.remove(); while (cells().length < 1) addRow(); $("aError").textContent = ""; tidyGrid(); };
    r.append(n, p, w, x); $("grid").append(r); return r;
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
  /* phones that allow it (Chrome on Android) can pick people straight from the contacts */
  if (navigator.contacts && navigator.contacts.select) {
    $("fromPhone").hidden = false;
    $("fromPhone").addEventListener("click", async function () {
      var got; try { got = await navigator.contacts.select(["name", "tel"], { multiple: true }); } catch (_) { return; }
      got.forEach(function (c) {
        var free = cells().find(function (x) { return !x.n.value.trim() && !x.p.value.trim(); }) || cells()[(addRow(), cells().length - 1)];
        free.n.value = (c.name && c.name[0] || "").slice(0, 80); free.p.value = c.tel && c.tel[0] || "";
      });
      tidyGrid();
    });
  }
  $("addForm").addEventListener("submit", async function (e) {
    e.preventDefault(); if ($("aSave").disabled) return;
    $("aError").textContent = "";
    var seen = {}, list = [], first = null; guests.forEach(function (g) { if (g.phone) seen[g.phone] = g.name + (g.host && g.host !== host ? ", on " + shortName(g.host) + "\u2019s list" : ""); });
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
    var gr = tidyGroup($("aGroup").value, host), h = host; list.forEach(function (g) { g.host = h; g.group = gr; });
    var r = await save(function (k) { return API.hostAdd(k, list); }, $("aError"), $("aSave"));
    if (!r) return;
    guests = guests.concat(r.value); render(); clearGrid(); toast(list.length === 1 ? list[0].name + " added" : list.length + " guests added");
  });
  $("plus").addEventListener("click", function () { addRow().children[0].focus(); });
  clearGrid();
  function openGuest(g) {
    editing = g; $("gName").value = g.name; $("gPhone").value = g.phone ? "+" + g.phone : ""; $("gError").textContent = "";
    $("gHost").replaceChildren.apply($("gHost"), HOSTS.map(function (n, i) { var o = el("option", "", n); o.value = i + 1; return o; })); if (!g.host) { var no = el("option", "", "No host yet"); no.value = ""; $("gHost").prepend(no); } $("gHost").value = g.host; $("gGroup").value = g.group;
    $("groups").replaceChildren.apply($("groups"), groupsOf(guests).map(function (n) { var o = el("option"); o.value = n; return o; }));
    $("guestDlg").showModal(); $("gName").focus();
  }
  $("guestForm").addEventListener("submit", async function (e) {
    e.preventDefault(); if ($("gSave").disabled) return;
    var c = check($("gName").value, $("gPhone").value), was = editing;
    if (c.errors.length) { $("gError").textContent = c.errors.join(". ") + "."; return; }
    var patch = { name: c.guest.name, phone: c.guest.phone, host: $("gHost").value, group: tidyGroup($("gGroup").value, $("gHost").value) };
    $("guestDlg").close(); swap(Object.assign({}, was, patch)); // shown at once; if saving fails, the true list comes back
    var r = await save(function (k) { return API.hostUpdate(k, was.id, patch); });
    if (r) { swap(r.value); toast("Changes saved"); }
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
    if (!g) return;
    deleting = null; $("delDlg").close(); guests = guests.filter(function (x) { return x.id !== g.id; }); render();
    if (await save(function (k) { return API.hostDelete(k, g.id); })) toast(g.name + " deleted");
  });


  /* ---------- download ---------- */
  $("csvBtn").addEventListener("click", function () {
    var cell = function (v) {
      v = String(v == null ? "" : v);
      if (/^\s*[=+\-@]/.test(v)) v = "'" + v; // never runs as a formula in Excel
      return '"' + v.replace(/"/g, '""') + '"';
    };
    var lines = [["Host", "Group", "Name", "Phone", "Reply", "Message", "Replied at", "Sent at", "Link"]];
    mine().forEach(function (g) {
      lines.push([HOSTS[g.host - 1] || "", g.group, g.name, g.phone, g.status === "yes" ? "Coming" : g.status === "no" ? "Not coming" : "Waiting", g.message, when(g.updatedAt), when(g.sentAt), linkFor(g)]);
    });
    var blob = new Blob(["\ufeff" + lines.map(function (l) { return l.map(cell).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = el("a"); a.href = URL.createObjectURL(blob); a.download = "darees-guests.csv";
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });


  /* ---------- start ---------- */
  // The private host link carries the key after #k=. That part is never sent to the web server.
  function start() {
    /* the old address sends hosts to the new one, with their private key */
    if (location.hostname === "azizmoiz504-dotcom.github.io") { var old = ""; try { old = localStorage.getItem(STORE) || ""; } catch (_) { /* private browsing */ } location.replace(CFG.siteUrl + "host.html" + (location.hash || (old ? "#k=" + old : ""))); return; }
    var m = /^#k=([A-Za-z0-9]{12,64})(?:&h=([1-9]))?$/.exec(location.hash);
    try { key = m ? m[1] : localStorage.getItem(STORE) || ""; if (key) localStorage.setItem(STORE, key); } catch (_) { key = m ? m[1] : ""; }
    if (!key) return stop();
    var h = m && m[2]; try { if (!h) h = localStorage.getItem(HOSTKEY); } catch (_) { /* private browsing */ }
    host = HOSTS[h - 1] ? String(h) : "";
    if (!m) history.replaceState(null, "", "#k=" + key + (host ? "&h=" + host : "")); // so copying the address always copies the full link
    $("nokey").hidden = true; $("app").hidden = false; loaded = false;
    try { var c = JSON.parse(localStorage.getItem(CACHE)); if (c && c.k === key && Array.isArray(c.g)) { guests = c.g; messages = c.m || {}; loaded = true; } } catch (_) { /* no copy yet */ }
    render(); load(true);
  }
  addEventListener("hashchange", start);
  start();
})();
