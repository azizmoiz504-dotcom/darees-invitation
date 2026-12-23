(function () {
  "use strict";
  var T = window.DareesAPI.tools, CFG = window.DAREES || {}, STORE = "darees-host-v1", MAX_LIST = 2000;
  var $ = function (id) { return document.getElementById(id); };
  var state = { v: 1, host: "", guests: [] }, guests = [], filter = "all", editing = null, deleting = null, restoring = null, rows = [], toastTimer;

  var FILTERS = [
    ["all", "All", function () { return true; }],
    ["yes", "Coming", function (g) { return g.status === "yes"; }],
    ["no", "Not coming", function (g) { return g.status === "no"; }],
    ["wait", "Waiting", function (g) { return !g.status; }],
    ["unsent", "Not sent", function (g) { return !g.sentAt; }]
  ];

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
  var people = T.people;
  function when(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  }
  function linkFor(g) { return T.inviteLink(g, state.host); }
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

  /* ---------- the saved list ---------- */
  function newId() {
    var a = new Uint8Array(16), abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    crypto.getRandomValues(a);
    return Array.from(a, function (b) { return abc[b % abc.length]; }).join("");
  }
  function isoDate(v) { var d = new Date(v || NaN); return isNaN(d) ? "" : d.toISOString(); }
  /** Makes sure a guest from storage or a backup file is complete and safe to use. */
  function tidyGuest(x) {
    if (!x || !T.validId(x.id)) return null;
    var g = { id: x.id, name: T.clean(x.name, 80), phone: String(x.phone || "").replace(/\D/g, "").slice(0, 15), men: T.count(x.men, 50), women: T.count(x.women, 50) };
    if (!g.name) return null;
    g.status = x.status === "yes" || x.status === "no" ? x.status : "";
    g.menComing = g.status === "yes" ? T.count(x.menComing, g.men) : 0;
    g.womenComing = g.status === "yes" ? T.count(x.womenComing, g.women) : 0;
    if (g.status === "yes" && g.menComing + g.womenComing < 1) g.status = "";
    g.message = T.clean(x.message, 500);
    g.updatedAt = isoDate(x.updatedAt);
    g.sentAt = isoDate(x.sentAt);
    g.sentLink = typeof x.sentLink === "string" ? x.sentLink.slice(0, 3000) : "";
    return g;
  }
  function tidyState(x) {
    if (!x || typeof x !== "object" || !Array.isArray(x.guests)) return null;
    var seen = new Set(), host = normalisePhone(x.host);
    return {
      v: 1, host: host.phone || "",
      guests: x.guests.slice(0, MAX_LIST).map(tidyGuest).filter(function (g) { return g && !seen.has(g.id) && seen.add(g.id); })
    };
  }
  function problem(text) {
    $("problem").hidden = !text;
    $("problem").querySelector("p").textContent = text || "";
  }
  function read() {
    var raw;
    try { raw = localStorage.getItem(STORE); } catch (_) {
      problem("This browser is not letting the page save anything. Open it in a normal window, not a private one.");
      return state;
    }
    if (!raw) return { v: 1, host: "", guests: [] };
    var s = null;
    try { s = tidyState(JSON.parse(raw)); } catch (_) { /* damaged */ }
    if (s) return s;
    try { localStorage.setItem(STORE + "-damaged", raw); localStorage.removeItem(STORE); } catch (_) { /* full */ }
    problem("The saved list could not be read. Please restore your latest backup.");
    return { v: 1, host: "", guests: [] };
  }
  /** Reads the newest list, changes it and saves it. Throws, and changes nothing, if it cannot be saved. */
  function change(fn) {
    var next = read(), out = fn(next);
    try { localStorage.setItem(STORE, JSON.stringify(next)); } catch (_) {
      throw new Error("This could not be saved. This browser may be private or out of space.");
    }
    state = next; guests = next.guests;
    render();
    return out;
  }
  function attempt(fn, errBox) {
    if (errBox) errBox.textContent = "";
    try { return { value: change(fn) }; } catch (err) {
      if (errBox) errBox.textContent = err.message; else toast(err.message);
      return null;
    }
  }
  function pick(s, id) {
    var g = s.guests.find(function (x) { return x.id === id; });
    if (!g) throw new Error("This guest is no longer on the list.");
    return g;
  }
  function addAll(list) {
    return attempt(function (s) {
      if (s.guests.length + list.length > MAX_LIST) throw new Error("The list can hold at most " + MAX_LIST + " guests.");
      s.guests = s.guests.concat(list.map(function (g) { return tidyGuest(Object.assign({ id: newId() }, g)); }));
    }, list.errBox);
  }
  window.addEventListener("storage", function (e) { // the list was changed in another tab
    if (e.key === STORE || e.key === null) { state = read(); guests = state.guests; render(); }
  });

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
    $("csvBtn").disabled = $("backupBtn").disabled = !guests.length;
    $("setup").hidden = !!state.host;

    var q = $("search").value.trim().toLowerCase(), digits = /^[\d\s+()\-]+$/.test(q) ? q.replace(/\D/g, "").replace(/^0+/, "") : "";
    var test = FILTERS.find(function (f) { return f[0] === filter; })[2];
    var shown = guests.filter(function (g) {
      return test(g) && (!q || g.name.toLowerCase().includes(q) || (digits && g.phone.includes(digits)));
    });
    $("empty").hidden = shown.length > 0;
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
    var stale = g.sentAt && g.sentLink && state.host && g.sentLink !== linkFor(g);
    li.append(top, dl);
    if (stale) li.append(el("p", "stale", "Details changed since this was sent. Send the new link."));
    if (g.message) li.append(el("p", "note", g.message));

    var acts = el("div", "card-actions"), send;
    var ready = state.host && g.men + g.women > 0;
    if (g.phone && ready) {
      send = el("a", "btn send" + (g.sentAt ? "" : " primary"));
      send.href = "https://wa.me/" + g.phone + "?text=" + encodeURIComponent(messageFor(g));
      send.target = "_blank"; send.rel = "noopener noreferrer"; send.dataset.act = "send";
      send.append(icon("chat"), g.sentAt ? "Send again on WhatsApp" : "Send on WhatsApp");
      send.setAttribute("aria-label", (g.sentAt ? "Send again on WhatsApp" : "Send on WhatsApp") + ", " + g.name);
      send.addEventListener("click", function () {
        // Wait until the link has opened before redrawing the card.
        setTimeout(function () {
          attempt(function (st) { var x = pick(st, g.id); x.sentAt = new Date().toISOString(); x.sentLink = T.inviteLink(x, st.host); });
        }, 0);
      });
    } else if (g.phone) {
      send = action("send primary", "send", "chat", "Send on WhatsApp", g.name, function () { needs(g); });
    } else {
      send = action("send", "send", "plus", "Add WhatsApp number", g.name, function () { openGuest(g); });
    }
    acts.append(send,
      action("quiet", "copy", "link", "Copy link", g.name, function () { if (ready) copy(linkFor(g)); else needs(g); }),
      action("quiet", "edit", "edit", "Edit", g.name, function () { openGuest(g); }),
      action("quiet del", "delete", "trash", "Delete", g.name, function () { openDelete(g); }));
    li.append(acts);
    return li;
  }
  /** A link cannot be made yet: ask for whatever is missing. */
  function needs(g) {
    if (!state.host) return openSettings("Please add your number before sending invitations.");
    openGuest(g);
    $("gError").textContent = "Please invite at least one person.";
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
    $("gSave").textContent = g ? "Save" : "Add guest";
    $("gName").value = g ? g.name : "";
    $("gPhone").value = g && g.phone ? "+" + g.phone : "";
    $("gMen").value = g ? g.men : 1;
    $("gWomen").value = g ? g.women : 1;
    $("editOnly").hidden = !g;
    $("gStatus").value = g ? g.status : "";
    $("gMenC").value = g && g.status === "yes" ? g.menComing : g ? g.men : 0;
    $("gWomenC").value = g && g.status === "yes" ? g.womenComing : g ? g.women : 0;
    $("comingWrap").hidden = $("gStatus").value !== "yes";
    $("gSent").checked = !!(g && g.sentAt);
    $("gError").textContent = "";
    $("guestDlg").showModal();
    $("gName").focus();
  }
  $("gStatus").addEventListener("change", function () { $("comingWrap").hidden = $("gStatus").value !== "yes"; });
  $("addBtn").addEventListener("click", function () { openGuest(); });
  $("guestForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var was = editing, noPhone = was && !was.phone && !$("gPhone").value.trim();
    var c = check($("gName").value, noPhone ? "97150000000" : $("gPhone").value, $("gMen").value, $("gWomen").value), d = c.guest;
    if (noPhone) d.phone = "";
    var status = was ? $("gStatus").value : "", men = 0, women = 0;
    if (status === "yes" && !c.errors.length) {
      men = $("gMenC").value.trim() || "0"; women = $("gWomenC").value.trim() || "0";
      if (!/^\d+$/.test(men) || !/^\d+$/.test(women)) c.errors.push("Men and women must be whole numbers");
      else {
        men = +men; women = +women;
        if (men > d.men || women > d.women) c.errors.push("More people are coming than invited. Raise the number invited or lower the number coming");
        else if (men + women < 1) c.errors.push("Choose at least one person coming");
      }
    }
    if (c.errors.length) { $("gError").textContent = c.errors.join(". ") + "."; return; }
    if (!was) {
      var list = [d]; list.errBox = $("gError");
      if (!addAll(list)) return;
    } else if (!attempt(function (s) {
      var g = pick(s, was.id);
      var replyChanged = status !== was.status || men !== was.menComing || women !== was.womenComing;
      Object.assign(g, d);
      if (replyChanged) { g.status = status; g.menComing = men; g.womenComing = women; g.updatedAt = new Date().toISOString(); }
      if ($("gSent").checked !== !!was.sentAt) { g.sentAt = $("gSent").checked ? new Date().toISOString() : ""; g.sentLink = g.sentAt && s.host ? T.inviteLink(g, s.host) : ""; }
    }, $("gError"))) return;
    $("guestDlg").close();
    toast(was ? "Changes saved" : d.name + " added");
    protect();
  });
  /** Asks the browser not to clear the list by itself. */
  function protect() { try { navigator.storage.persist().catch(function () {}); } catch (_) { /* not supported */ } }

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
  $("pasteForm").addEventListener("submit", function (e) {
    e.preventDefault();
    preview();
    if ($("pasteSave").disabled) return;
    var list = rows.map(function (r) { return r.guest; });
    list.errBox = $("pasteError");
    if (!addAll(list)) return;
    $("pasteDlg").close();
    toast(list.length + (list.length === 1 ? " guest added" : " guests added"));
    protect();
  });

  /* ---------- delete ---------- */
  function openDelete(g) {
    deleting = g;
    $("delText").textContent = g.name + " will be removed from your list. An invitation you already sent will still open. This cannot be undone.";
    $("delError").textContent = "";
    $("delDlg").showModal();
  }
  $("delForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var g = deleting;
    if (!attempt(function (s) { s.guests = s.guests.filter(function (x) { return x.id !== g.id; }); }, $("delError"))) return;
    $("delDlg").close();
    toast(g.name + " deleted");
  });

  /* ---------- replies ---------- */
  function describe(r) {
    return r.name + ", " + (r.status === "yes" ? "coming, " + people(r.menComing, r.womenComing) : "not coming");
  }
  function banner(text, warn, addFn) {
    var box = el("div", "reply" + (warn ? " warn" : "")), acts = el("div");
    box.append(el("p", "", text), acts);
    var button = function (cls, label, fn) {
      var b = el("button", "btn " + cls, label); b.type = "button";
      b.addEventListener("click", function () { if (!fn || fn()) box.remove(); });
      acts.append(b);
    };
    if (addFn) button("primary", "Add to list", addFn);
    button("quiet", addFn ? "Ignore" : "Close");
    $("replies").append(box);
  }
  function putReply(g, r) {
    g.status = r.status; g.message = r.message; g.updatedAt = r.updatedAt;
    g.menComing = Math.min(r.menComing, g.men); g.womenComing = Math.min(r.womenComing, g.women);
  }
  function takeReply(r) {
    var result = attempt(function (s) {
      var g = s.guests.find(function (x) { return x.id === r.id; });
      if (!g) return { kind: "unknown" };
      if (g.updatedAt && g.updatedAt >= r.updatedAt) {
        var same = g.status === r.status && g.message === r.message && g.menComing === Math.min(r.menComing, g.men) && g.womenComing === Math.min(r.womenComing, g.women);
        return { kind: same ? "same" : "old", guest: g };
      }
      var before = Object.assign({}, g);
      putReply(g, r);
      if (g.status === "yes" && g.menComing + g.womenComing < 1) { Object.assign(g, before); return { kind: "limit", guest: g }; }
      return { kind: "saved", guest: g };
    });
    if (!result) return banner("The reply from " + r.name + " could not be saved. Please try again.", true);
    var k = result.value.kind, g = result.value.guest;
    if (k === "saved") banner("Reply saved: " + describe(g));
    else if (k === "same") banner("Already saved: " + describe(g));
    else if (k === "old") banner("Nothing changed. Your list already has a newer reply for " + describe(g) + ".");
    else if (k === "limit") banner("Not saved: " + describe(r) + ". This does not match who is invited. Edit the guest to change it.", true);
    else banner("Not on this list: " + describe(r) + ". Is your list on another device?", true, function () {
      return attempt(function (s) {
        if (s.guests.some(function (x) { return x.id === r.id; })) return;
        s.guests.push(tidyGuest(Object.assign({ men: r.menComing, women: r.womenComing }, r)));
      });
    });
  }
  function repliesIn(text) {
    var out = [], bad = 0;
    for (var m of String(text).slice(0, 500000).matchAll(/#r=([A-Za-z0-9_-]+)/g)) {
      var r = T.readReply(m[1]);
      if (r) out.push(r); else bad++;
    }
    return { good: out, bad: bad };
  }
  function openReplyLink() {
    if (!/^#r=/.test(location.hash)) return;
    var found = repliesIn(location.hash);
    history.replaceState(null, "", location.pathname + location.search);
    $("replies").replaceChildren();
    if (found.good.length) found.good.forEach(takeReply);
    else banner("This reply link is not complete. Copy the whole WhatsApp message and use Paste a reply.", true);
    scrollTo(0, 0);
  }
  window.addEventListener("hashchange", openReplyLink);
  $("replyBtn").addEventListener("click", function () {
    $("replyText").value = ""; $("replyError").textContent = "";
    $("replyDlg").showModal(); $("replyText").focus();
  });
  $("replyForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var found = repliesIn($("replyText").value);
    if (!found.good.length) {
      $("replyError").textContent = found.bad ? "The link in this message is not complete. Please copy the whole message again." : "There is no reply link in this message. You can also set the reply yourself with Edit.";
      return;
    }
    $("replyDlg").close();
    $("replies").replaceChildren();
    found.good.forEach(takeReply);
    if (found.bad) banner(found.bad + (found.bad === 1 ? " reply was" : " replies were") + " not complete and could not be read.", true);
    scrollTo(0, 0);
  });

  /* ---------- settings ---------- */
  function openSettings(note) {
    $("hostPhone").value = state.host ? "+" + state.host : "";
    $("setError").textContent = note || "";
    $("setDlg").showModal();
    $("hostPhone").focus();
  }
  $("setBtn").addEventListener("click", function () { openSettings(); });
  $("setup").querySelector("button").addEventListener("click", function () { openSettings(); });
  $("setForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var p = normalisePhone($("hostPhone").value);
    if (p.error) { $("setError").textContent = p.error + "."; return; }
    if (!attempt(function (s) { s.host = p.phone; }, $("setError"))) return;
    $("setDlg").close();
    toast("Number saved");
  });

  /* ---------- backup and restore ---------- */
  function download(text, type, name) {
    var a = el("a"); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  $("backupBtn").addEventListener("click", function () {
    var d = new Date(), two = function (n) { return String(n).padStart(2, "0"); };
    download(JSON.stringify(Object.assign({ app: "darees" }, state), null, 1), "application/json", "darees-backup-" + d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) + ".json");
    toast("Backup downloaded");
  });
  $("restoreBtn").addEventListener("click", function () { $("file").value = ""; $("file").click(); });
  $("file").addEventListener("change", async function () {
    var f = $("file").files[0], s = null;
    if (!f) return;
    try { if (f.size < 5e6) s = tidyState(JSON.parse(await f.text())); } catch (_) { /* not a backup */ }
    if (!s || !s.guests.length) return toast("This is not a Darees backup file");
    restoring = s;
    if (!guests.length) return restore();
    $("restoreText").textContent = "The " + guests.length + (guests.length === 1 ? " guest" : " guests") + " here will be replaced by " + s.guests.length + " from the backup. Replies saved after that backup will be lost.";
    $("restoreError").textContent = "";
    $("restoreDlg").showModal();
  });
  function restore() {
    var ok = attempt(function (s) { s.guests = restoring.guests; s.host = restoring.host || s.host; }, $("restoreDlg").open ? $("restoreError") : null);
    if (!ok) return;
    $("restoreDlg").close();
    problem("");
    toast("Backup restored");
  }
  $("restoreForm").addEventListener("submit", function (e) { e.preventDefault(); restore(); });

  /* ---------- download ---------- */
  $("csvBtn").addEventListener("click", function () {
    var cell = function (v) {
      v = String(v == null ? "" : v);
      if (/^\s*[=+\-@]/.test(v)) v = "'" + v; // never runs as a formula in Excel
      return '"' + v.replace(/"/g, '""') + '"';
    };
    var lines = [["Name", "Phone", "Men invited", "Women invited", "Reply", "Men coming", "Women coming", "Message", "Replied at", "Sent at", "Link"]];
    guests.forEach(function (g) {
      lines.push([g.name, g.phone, g.men, g.women, g.status === "yes" ? "Coming" : g.status === "no" ? "Not coming" : "Waiting", g.menComing, g.womenComing, g.message, when(g.updatedAt), when(g.sentAt), state.host && g.men + g.women > 0 ? linkFor(g) : ""]);
    });
    download("\ufeff" + lines.map(function (l) { return l.map(cell).join(","); }).join("\r\n"), "text/csv;charset=utf-8", "darees-guests.csv");
  });

  /* ---------- start ---------- */
  state = read(); guests = state.guests;
  render();
  openReplyLink();
  if (!state.host && !guests.length && !$("replies").children.length && $("problem").hidden) openSettings();
})();
