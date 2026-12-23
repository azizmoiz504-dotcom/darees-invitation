/*
  DareesAPI: no server. The invitation details travel inside the guest's own link,
  and the reply travels back to the host inside a WhatsApp message.
*/
(function () {
  "use strict";
  var MAX_EACH = 50, MAX_NAME = 80, MAX_MESSAGE = 500, MAX_TOKEN = 6000, memory = {};
  var BROKEN = "We could not open this invitation. Please open the full link from your WhatsApp message.";

  function fail(message, code) { var e = new Error(message); e.code = code || "error"; return e; }
  function count(v, max) {
    var n = Math.floor(Number(v));
    return isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
  }
  function tidy(s) { return s.replace(/[\uD800-\uDFFF]/gu, ""); } // half an emoji cannot go in a link
  function clean(v, max) {
    return tidy(tidy(String(v == null ? "" : v)).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max));
  }
  function validId(id) { return typeof id === "string" && /^[A-Za-z0-9]{8,40}$/.test(id); }
  function people(men, women) {
    var out = [];
    if (men) out.push(men + (men === 1 ? " man" : " men"));
    if (women) out.push(women + (women === 1 ? " woman" : " women"));
    return out.join(", ") || "no one";
  }

  /* ---------- links ---------- */
  function encode(list) {
    var json = JSON.stringify(list), out;
    do {
      var bin = "";
      new TextEncoder().encode(json).forEach(function (b) { bin += String.fromCharCode(b); });
      out = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      json += " "; // WhatsApp can drop a - or _ at the very end of a link, so never end on one
    } while (/[-_]$/.test(out));
    return out;
  }
  function decode(token) {
    try {
      if (typeof token !== "string" || token.length > MAX_TOKEN || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
      var bin = atob(token.replace(/-/g, "+").replace(/_/g, "/"));
      var list = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })));
      return Array.isArray(list) ? list : null;
    } catch (_) { return null; }
  }
  function base() {
    var set = String((window.DAREES && window.DAREES.siteUrl) || "").trim().replace(/[?#].*$/, "");
    if (!set) return new URL("./", location.href.split(/[?#]/)[0]).href;
    return set.replace(/\/*$/, "/");
  }
  function inviteLink(g, hostPhone) {
    return base() + "#g=" + encode([g.id, g.name, g.men, g.women, hostPhone]);
  }
  /** Turns the coded part of a "For the hosts" link back into a reply, or null if it is damaged. */
  function readReply(token) {
    var a = decode(token);
    if (!a || !validId(a[0]) || (a[2] !== "yes" && a[2] !== "no")) return null;
    var yes = a[2] === "yes", t = Number(a[6]);
    var r = {
      id: a[0], name: clean(a[1], MAX_NAME), status: a[2],
      menComing: yes ? count(a[3], MAX_EACH) : 0, womenComing: yes ? count(a[4], MAX_EACH) : 0,
      message: clean(a[5], MAX_MESSAGE)
    };
    if (!r.name || !(t > 0) || (yes && r.menComing + r.womenComing < 1)) return null;
    r.updatedAt = new Date(Math.min(t, Date.now())).toISOString();
    return r;
  }

  /* ---------- the guest's saved reply, on the guest's own phone ---------- */
  function saved(id) {
    try { return JSON.parse(localStorage.getItem("darees-reply-" + id)) || memory[id]; } catch (_) { return memory[id]; }
  }
  function keep(id, r) {
    memory[id] = r;
    try { localStorage.setItem("darees-reply-" + id, JSON.stringify(r)); } catch (_) { /* private browsing */ }
  }

  function open(token) {
    var a = token === "demo" ? ["demo", "Guest", 2, 2, ""] : decode(token);
    if (!a) throw fail(BROKEN, "notfound");
    var g = { id: a[0], name: clean(a[1], MAX_NAME), men: count(a[2], MAX_EACH), women: count(a[3], MAX_EACH), status: "", menComing: 0, womenComing: 0, message: "" };
    var phone = String(a[4] == null ? "" : a[4]);
    if (token !== "demo" && (!validId(g.id) || !/^[1-9]\d{7,14}$/.test(phone))) throw fail(BROKEN, "notfound");
    if (!g.name || g.men + g.women < 1) throw fail(BROKEN, "notfound");
    return { guest: g, phone: phone };
  }
  function whatsappUrl(g, phone, at) {
    if (!phone) return "";
    var text = "Salaam, this is " + g.name + ".\n\n" +
      (g.status === "yes" ? "Coming to the Darees: " + people(g.menComing, g.womenComing) + "." : "Not able to come to the Darees.") +
      (g.message ? "\n\n" + g.message : "") +
      "\n\nFor the hosts:\n" + base() + "host.html#r=" +
      encode([g.id, g.name, g.status, g.menComing, g.womenComing, g.message, at]);
    return "https://wa.me/" + phone + "?text=" + encodeURIComponent(text);
  }

  window.DareesAPI = {
    demo: false,
    /** The coded part of this page's link, or "" if there is none. */
    guestId: function () {
      var m = /[#&]g=([A-Za-z0-9_-]+)/.exec(location.hash) || /[?&]g=([A-Za-z0-9_-]+)/.exec(location.search);
      return m ? m[1] : "";
    },
    async getGuest(token) {
      var o = open(token), g = o.guest, r = saved(g.id);
      g.whatsappUrl = "";
      if (r && (r.status === "yes" || r.status === "no")) {
        var men = r.status === "yes" ? count(r.men, g.men) : 0, women = r.status === "yes" ? count(r.women, g.women) : 0;
        if (r.status === "no" || men + women > 0) {
          g.status = r.status; g.menComing = men; g.womenComing = women; g.message = clean(r.message, MAX_MESSAGE);
          g.whatsappUrl = whatsappUrl(g, o.phone, Number(r.at) || Date.now());
        }
      }
      return g;
    },
    async reply(token, r) {
      r = r || {};
      var o = open(token), g = o.guest, yes = r.status === "yes";
      if (!yes && r.status !== "no") throw fail("Please choose whether you are coming.", "invalid");
      g.status = r.status;
      g.menComing = yes ? count(r.men, g.men) : 0;
      g.womenComing = yes ? count(r.women, g.women) : 0;
      if (yes && g.menComing + g.womenComing < 1) throw fail("Please choose at least one person.", "invalid");
      g.message = clean(r.message, MAX_MESSAGE);
      var at = Date.now();
      keep(g.id, { status: g.status, men: g.menComing, women: g.womenComing, message: g.message, at: at });
      g.whatsappUrl = whatsappUrl(g, o.phone, at);
      return g;
    },
    // Shared with the host page.
    tools: { clean: clean, count: count, validId: validId, people: people, inviteLink: inviteLink, readReply: readReply }
  };
})();
