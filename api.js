/* DareesAPI: talks to the Google Sheet, or to this browser only when apiUrl is blank (demo). */
(function () {
  "use strict";
  var url = String((window.DAREES && window.DAREES.apiUrl) || "").trim();
  var demo = !url;
  var MAX_EACH = 50, MAX_ADD = 300;

  function fail(message, code) {
    var e = new Error(message);
    e.code = code || "error";
    return e;
  }

  /* ---------- live mode ---------- */
  async function request(target, options) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 30000);
    var data;
    try {
      var res = await fetch(target, Object.assign({
        cache: "no-store", credentials: "omit", redirect: "follow", signal: ctl.signal
      }, options));
      var text = await res.text();
      try { data = JSON.parse(text); } catch (_) { data = null; }
    } catch (err) {
      throw err && err.name === "AbortError"
        ? fail("This is taking too long. Please check your internet and try again.", "timeout")
        : fail("We could not connect. Please check your internet and try again.", "network");
    } finally {
      clearTimeout(timer);
    }
    if (!data || typeof data !== "object") throw fail("Something went wrong. Please try again in a moment.", "server");
    if (!data.ok) throw fail(data.error || "Something went wrong. Please try again.", data.code);
    return data;
  }
  function post(body) {
    // text/plain avoids a CORS preflight, which Apps Script cannot answer.
    return request(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    });
  }

  var live = {
    async getGuest(id) {
      var early = window.__early; window.__early = null; // asked while the page was still loading
      if (early && early.id === id && early.url === url) { var d = await early.data; if (d && d.ok) return d.guest; if (d && d.code) throw fail(d.error || "Something went wrong. Please try again.", d.code); }
      var sep = url.indexOf("?") < 0 ? "?" : "&";
      return (await request(url + sep + "action=guest&id=" + encodeURIComponent(id || ""))).guest;
    },
    async reply(id, r) {
      r = r || {};
      return (await post({ action: "reply", id: id, status: r.status, men: r.men, women: r.women, message: r.message })).guest;
    },
    async hostList(key) { return (await post({ action: "hostList", key: key })).guests; },
    async hostAll(key) { var r = await post({ action: "hostList", key: key }); return { guests: r.guests, messages: r.messages || {} }; },
    async hostMessage(key, host, text) { return (await post({ action: "hostMessage", key: key, host: host, text: text })).messages; },
    async hostAdd(key, guests) { return (await post({ action: "hostAdd", key: key, guests: guests })).guests; },
    async hostUpdate(key, id, patch) { return (await post({ action: "hostUpdate", key: key, id: id, patch: patch })).guest; },
    async hostDelete(key, id) { await post({ action: "hostDelete", key: key, id: id }); return true; }
  };

  /* ---------- demo mode: same rules as Code.gs, kept in this browser ---------- */
  var STORE = "darees-demo", memory = null;
  function read() {
    var rows = null;
    try { rows = JSON.parse(localStorage.getItem(STORE)); } catch (_) { rows = memory; }
    if (!Array.isArray(rows)) rows = memory || [];
    if (!rows.some(function (g) { return g.id === "demo"; })) {
      rows.unshift({ id: "demo", name: "Guest", phone: "", men: 2, women: 2, status: "", menComing: 0, womenComing: 0, message: "", updatedAt: "", sentAt: "" });
    }
    return rows;
  }
  function write(rows) {
    memory = rows;
    try { localStorage.setItem(STORE, JSON.stringify(rows)); } catch (_) { /* private browsing */ }
  }
  function count(v, max) {
    var n = Math.floor(Number(v));
    return isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
  }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId() {
    var a = new Uint8Array(16), abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    crypto.getRandomValues(a);
    return Array.from(a, function (b) { return abc[b % abc.length]; }).join("");
  }
  function pub(g) {
    return { id: g.id, name: g.name, men: g.men, women: g.women, status: g.status, menComing: g.menComing, womenComing: g.womenComing, message: g.message };
  }
  function find(rows, id) {
    var g = rows.find(function (x) { return x.id === id; });
    if (!g) throw fail("We could not find this invitation. Please check your link.", "notfound");
    return g;
  }
  function auth(key) { if (key !== "demo") throw fail("That host key is not right.", "auth"); }
  function details(g) {
    var d = {
      name: clean(g && g.name, 80).replace(/\s+/g, " "),
      phone: String((g && g.phone) || "").replace(/\D/g, ""),
      men: count(g && g.men, MAX_EACH),
      women: count(g && g.women, MAX_EACH)
    };
    if (!d.name) throw fail("Please enter a name.", "invalid");
    if (d.phone.length < 8 || d.phone.length > 15) throw fail("Please check the WhatsApp number for " + d.name + ".", "invalid");
    if (d.men + d.women < 1) throw fail("Please invite at least one person for " + d.name + ".", "invalid");
    return d;
  }

  var local = {
    async getGuest(id) { return pub(find(read(), id)); },
    async reply(id, r) {
      r = r || {};
      var rows = read(), g = find(rows, id);
      if (r.status !== "yes" && r.status !== "no") throw fail("Please choose whether you are coming.", "invalid");
      var men = r.status === "yes" ? count(r.men, g.men) : 0;
      var women = r.status === "yes" ? count(r.women, g.women) : 0;
      if (r.status === "yes" && men + women < 1) throw fail("Please choose at least one person.", "invalid");
      g.status = r.status; g.menComing = men; g.womenComing = women;
      g.message = clean(r.message, 500); g.updatedAt = new Date().toISOString();
      write(rows);
      return pub(g);
    },
    async hostList(key) { auth(key); return read(); },
    async hostAll(key) { auth(key); return { guests: read(), messages: {} }; },
    async hostMessage(key, host, text) { auth(key); var m = {}; m[host] = text; return m; },
    async hostAdd(key, guests) {
      auth(key);
      if (!Array.isArray(guests) || !guests.length) throw fail("There are no guests to add.", "invalid");
      if (guests.length > MAX_ADD) throw fail("Please add at most 300 guests at a time.", "invalid");
      var rows = read();
      var added = guests.map(function (g) {
        return Object.assign({ id: newId() }, details(g), { status: "", menComing: 0, womenComing: 0, message: "", updatedAt: "", sentAt: "", host: g.host || "", group: g.group || "" });
      });
      write(rows.concat(added));
      return added;
    },
    async hostUpdate(key, id, patch) {
      auth(key);
      patch = patch || {};
      var rows = read(), g = find(rows, id);
      if (["name", "phone", "men", "women"].some(function (k) { return k in patch; })) {
        Object.assign(g, details(Object.assign({}, g, patch)));
        g.menComing = Math.min(g.menComing, g.men); g.womenComing = Math.min(g.womenComing, g.women);
        if (g.status === "yes" && g.menComing + g.womenComing < 1) g.status = "";
      }
      if ("host" in patch) g.host = patch.host; if ("group" in patch) g.group = patch.group;
      if ("sentAt" in patch) g.sentAt = patch.sentAt ? new Date().toISOString() : "";
      write(rows);
      return g;
    },
    async hostDelete(key, id) {
      auth(key);
      var rows = read(); find(rows, id);
      write(rows.filter(function (g) { return g.id !== id; }));
      return true;
    }
  };

  window.DareesAPI = Object.assign({ demo: demo }, demo ? local : live);
})();
