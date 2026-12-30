/* FixConnect AI – portal bridge (injected by the server into /customer and /technician).
 *
 * The portals keep working exactly as before. This file only:
 *   1. makes Logout end the server session,
 *   2. pushes real booking / job / chat / availability actions to the API,
 *   3. polls the API and merges the other side's changes into the portal's own state (window.S),
 *      then asks the portal to re-render with its own go().
 *
 * Everything else in the portals (payments, invoices, reviews, profile edits, ...) is untouched
 * demo behaviour that stays in the page; see README "What is / is not connected".
 *
 * Real records are recognised by an extra `srv` property (the server id) on the portal's own objects.
 */
(function () {
  'use strict';
  var role = window.__FC_ROLE, S = window.S, go = window.go, toast = window.toast, Q = window.Q;
  if (!role || !S || typeof go !== 'function') return;

  var isCust = role === 'customer';
  var API = '/api/' + role + '/';
  var PFX = isCust ? 'SV-' : 'FC-';
  var LIST = isCust ? 'SV' : 'J';            // portal collection that holds bookings / jobs
  var POLL_MS = 6000;
  var BASE = 4000;                           // must match ID_BASE in server.js
  var writes = 0;                            // in-flight writes: polling pauses so it cannot race them
  var lastSig = null, firstLoad = true, pre = {};

  var fid = function (n) { return PFX + (BASE + n); };
  var find = function (arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i]; return null; };
  var tl = function (iso) { return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
  var inr = function (n) { return '₹' + Number(n).toLocaleString('en-IN'); };

  function api(method, url, body) {
    var opt = { method: method, credentials: 'same-origin', headers: {} };
    if (method !== 'GET') { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body || {}); }
    return fetch(url, opt).then(function (r) {
      if (r.status === 401) { location.href = '/'; throw new Error('Session expired'); }
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || 'Request failed'); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function write(promiseFn, onFail) {
    writes++;
    return promiseFn().catch(function (err) { toast(err.message); if (onFail) onFail(err); })
      .then(function (v) { writes--; return v; }, function (e) { writes--; throw e; });
  }
  function note(cat, icon, text) { S.N.unshift([cat, icon, text, 'now', 1]); }

  /* ---- re-render without losing the user's place or typing ---- */
  function busy() {
    var a = document.activeElement;
    return !!document.querySelector('.dr') || !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }
  function rerender() {
    if (!S.v) return;
    var y = window.scrollY;
    go(S.v);
    window.scrollTo(0, y);
    var ch = document.querySelector('.ch'); if (ch) ch.scrollTop = 1e5;
  }

  /* ---- merge helpers ---- */
  function mergeMessages(key, msgs, who) {
    var arr = S.CM[key] = S.CM[key] || [];
    var seen = arr.mids = arr.mids || {};
    msgs.forEach(function (m) {
      if (seen[m.id]) return;
      seen[m.id] = 1;
      arr.push([m.text, m.mine ? 1 : 0, tl(m.at)]);
      if (!m.mine && !firstLoad) {
        note(isCust ? 'Technician updates' : 'Job updates', '💬', 'New message from ' + who + ' (' + key + ')');
        toast('New message from ' + who);
      }
    });
  }

  function mergeCustomer(d) {
    d.bookings.slice().reverse().forEach(function (b) {          // oldest first, so unshift leaves newest on top
      var id = fid(b.id), s = find(S.SV, id), tname = b.technician ? b.technician.name : (b.requestedTech || 'Technician');
      if (!s) {
        s = { id: id, svc: b.service, t: tname, d: b.date, tm: b.time, al: b.addressLabel, ad: b.address, s: b.status, est: b.estimate, n: b.note || '—', srv: b.id };
        S.SV.unshift(s);
      } else {
        var changed = s.s !== b.status || !!s.c !== b.cancelled;
        s.t = tname; s.d = b.date; s.tm = b.time; s.s = b.status; s.srv = b.id;
        if (changed && !firstLoad) {
          var TSN = ['Booked', 'Technician assigned', 'On the way', 'Arrived', 'In progress', 'Completed'];
          var txt = b.cancelled ? id + ' was cancelled' : id + ' status: ' + TSN[b.status];
          note('Service updates', '🛠️', txt); toast(txt);
        }
      }
      if (b.cancelled) s.c = 1; else delete s.c;
      mergeMessages(id, b.messages, tname);
    });
  }

  function mergeTechnician(d) {
    S.on = d.online;
    var real = d.requests.map(function (r) {
      var a = [r.service, r.area, '—', inr(r.estimate), r.date, r.time, 0, r.note || '—']; a.sid = r.id; return a;
    });
    S.R = real.concat(S.R.filter(function (x) { return !x.sid; }));
    var seen = {};
    d.jobs.slice().reverse().forEach(function (b) {
      var id = fid(b.id), j = find(S.J, id); seen[id] = 1;
      if (!j) {
        j = { id: id, svc: b.service, c: b.customer.name, ph: b.customer.phone, ar: b.area, ad: b.address, d: b.date, tm: b.time, s: b.status, a: b.estimate, n: b.note || '—', srv: b.id };
        S.J.unshift(j);
      } else {
        var changed = !!j.x !== b.cancelled;
        j.d = b.date; j.tm = b.time; j.s = b.status; j.srv = b.id;
        if (changed && !firstLoad && b.cancelled) { note('Job updates', '⚠️', id + ' was cancelled by the customer'); toast(id + ' was cancelled by the customer'); }
      }
      if (b.cancelled) j.x = 1; else delete j.x;
      mergeMessages(id, b.messages, b.customer.name);
    });
    if (!d.jobsTruncated) S.J.forEach(function (j) {               // gone from the server = cancelled / re-matched
      if (j.srv && !seen[j.id] && !j.x && j.s < 4) j.x = 1;
    });
  }

  /* ---- polling ---- */
  function poll(force) {
    if (writes > 0 || document.hidden && !force) return;
    api('GET', API + (isCust ? 'bookings' : 'jobs')).then(function (d) {
      var sig = JSON.stringify(d);
      if (!force && sig === lastSig) return;
      if (writes > 0) return;                                       // a write started meanwhile; retry next tick
      if (!force && !firstLoad && busy()) return;                   // never re-render over a modal or while typing
      lastSig = sig;
      (isCust ? mergeCustomer : mergeTechnician)(d);
      firstLoad = false;
      rerender();
    }).catch(function () { /* offline or transient: keep the portal usable and try again */ });
  }

  /* ---- capture phase: remember what the portal is about to change ---- */
  document.addEventListener('click', function (e) {
    var out = e.target.closest && e.target.closest('#out');
    if (out) {                                                       // Logout: end the server session first
      e.preventDefault(); e.stopImmediatePropagation();
      var done = function () { try { sessionStorage.removeItem('fc_role'); } catch (x) { } location.href = '/'; };
      fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(done, done);
      return;
    }
    var t = e.target.closest && e.target.closest('[data-a]');
    if (!t) return;
    var a = t.dataset.a;
    pre = { a: a, d: t.dataset.d };
    if (isCust && a === 'adv') {                                     // "Demo: advance status" must not fake a real booking's progress
      var cur = S.SV.filter(function (x) { return !x.c && x.s >= 2 && x.s < 5; })[0];
      if (cur && cur.srv) { e.preventDefault(); e.stopImmediatePropagation(); toast('Status updates come from your technician'); return; }
    }
    if (a === 'xrq') pre.len = S.SV.length;
    if (a === 'rsok') { var rd = Q('#rd'); pre.rd = rd && rd.value; }
    if (a === 'send') { pre.cv = S.cv; pre.n = (S.CM[S.cv] || []).length; }
    if (a === 'acc') { var r = S.R[+t.dataset.d]; pre.sid = r && r.sid; pre.jl = S.J.length; }
    if (a === 'dec') { var r2 = S.R[+t.dataset.d]; pre.sid = r2 && r2.sid; }
    if (a === 'step' || a === 'next' || a === 'start') pre.snap = S.J.map(function (j) { return j.s; });
  }, true);

  /* ---- bubble phase (after the portal's own handler ran): push the change ---- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-a]');
    if (!t || pre.a !== t.dataset.a) return;
    var a = pre.a, id = pre.d, item;

    if (isCust) {
      if (a === 'xrq' && S.SV.length > pre.len) {                    // customer requested a technician
        var n = S.SV[S.SV.length - 1];
        write(function () {
          return api('POST', API + 'bookings', { service: n.svc, note: n.n, address: n.ad, addressLabel: n.al, date: n.d, time: n.tm, estimate: n.est, techName: n.t })
            .then(function (r) {
              var old = n.id, nid = fid(r.booking.id), dup = find(S.SV, nid);
              if (dup && dup !== n) S.SV.splice(S.SV.indexOf(dup), 1);
              S.SV.splice(S.SV.indexOf(n), 1);
              n.id = nid; n.srv = r.booking.id; S.SV.unshift(n);
              S.N.forEach(function (x) { if (x[2] && x[2].indexOf('(' + old + ')') > -1) x[2] = x[2].replace('(' + old + ')', '(' + nid + ')'); });
              lastSig = null; rerender();
            });
        }, function () { var i = S.SV.indexOf(n); if (i > -1) S.SV.splice(i, 1); rerender(); });
      }
      if (a === 'cxok' && (item = find(S.SV, id)) && item.srv)
        write(function () { return api('POST', API + 'bookings/' + item.srv + '/cancel'); }, function () { poll(true); });
      if (a === 'rsok' && pre.rd && (item = find(S.SV, id)) && item.srv)
        write(function () { return api('POST', API + 'bookings/' + item.srv + '/reschedule', { date: item.d, time: item.tm }); }, function () { poll(true); });
    } else {
      if (a === 'acc' && pre.sid && S.J.length > pre.jl) {           // technician accepted a real request
        var j = S.J[0];
        write(function () {
          return api('POST', API + 'requests/' + pre.sid + '/accept').then(function (r) {
            var b = r.job, old = j.id, nid = fid(b.id);
            j.id = nid; j.srv = b.id; j.c = b.customer.name; j.ph = b.customer.phone; j.ar = b.area; j.ad = b.address;
            j.d = b.date; j.tm = b.time; j.a = b.estimate; j.n = b.note || '—'; j.s = b.status;
            S.N.forEach(function (x) { if (x[2] && x[2].indexOf(old) > -1) x[2] = x[2].replace(old, nid); });
            lastSig = null; rerender();
          });
        }, function () { var i = S.J.indexOf(j); if (i > -1) S.J.splice(i, 1); poll(true); });
      }
      if (a === 'dec' && pre.sid) api('POST', API + 'requests/' + pre.sid + '/decline').catch(function () { });
      if ((a === 'step' || a === 'next' || a === 'start') && pre.snap)
        S.J.forEach(function (j, i) {
          if (j.srv && j.s !== pre.snap[i])
            write(function () { return api('POST', API + 'jobs/' + j.srv + '/status', { status: j.s }); }, function () { poll(true); });
        });
      if (a === 'rsok' && pre.rd && (item = find(S.J, id)) && item.srv)
        write(function () { return api('POST', API + 'jobs/' + item.srv + '/reschedule', { date: item.d, time: item.tm }); }, function () { poll(true); });
      if (a === 'cxok' && (item = find(S.J, id)) && item.srv)
        write(function () { return api('POST', API + 'jobs/' + item.srv + '/cancel'); }, function () { poll(true); });
      if (a === 'tgl' && id === 'on')
        write(function () { return api('PUT', API + 'availability', { online: !!S.on }); }, function () { poll(true); });
    }

    if (a === 'send') {                                              // chat message (both roles)
      var arr = S.CM[pre.cv];
      item = find(S[LIST], pre.cv);
      if (arr && arr.length > pre.n && item && item.srv) {
        var m = arr[arr.length - 1];
        write(function () {
          return api('POST', API + (isCust ? 'bookings/' : 'jobs/') + item.srv + '/messages', { text: m[0] })
            .then(function (r) { (arr.mids = arr.mids || {})[r.message.id] = 1; });
        });
      }
    }
  });

  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  poll(true);
  setInterval(poll, POLL_MS);
})();
