/* FixConnect AI – homepage glue (loaded by Index.html).
 *
 * Index.html already validates its login / sign-up forms and then dispatches the
 * `fixconnect:login` / `fixconnect:signup` events ("hook your backend here").
 * This file is that hook. It does not touch or replace any existing homepage code:
 *   - sends the credentials to the server,
 *   - shows server errors in the existing #lgMsg / #sgMsg message areas,
 *   - on success opens the portal that matches the role (/customer or /technician),
 *   - if a session already exists, the nav "Login" link becomes "My Portal".
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  function post(url, body) {
    return fetch(url, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
        return j;
      });
    });
  }
  function enter(res) {
    try { sessionStorage.setItem('fc_role', res.role); } catch (e) { /* storage may be blocked */ }
    location.href = res.redirect;
  }

  document.addEventListener('fixconnect:login', function (e) {
    var d = e.detail || {}, msg = $('lgMsg'), remember = document.querySelector('#lgF [name=remember]');
    post('/api/auth/login', { role: d.role, id: d.id, password: $('lgPw').value, remember: !!(remember && remember.checked) })
      .then(enter)
      .catch(function (err) { if (msg) msg.textContent = err.message; });
  });

  document.addEventListener('fixconnect:signup', function (e) {
    var d = e.detail || {}, msg = $('sgMsg');
    post('/api/auth/signup', { role: d.role, name: d.name, phone: d.phone, email: d.email, skill: d.skill, password: $('sgPw').value })
      .then(enter)
      .catch(function (err) { if (msg) msg.textContent = err.message; });
  });

  /* Signed-in visitors: "Login" in the nav becomes "My Portal" (Homepage -> Portal). */
  var link = document.querySelector('nav a[href="login.html"]');
  fetch('/api/auth/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    if (j.user && link) {
      link.textContent = 'My Portal';
      link.setAttribute('href', j.user.portal);
      /* capture phase: runs before the page's own handler that opens the login panel */
      link.addEventListener('click', function (ev) { ev.stopImmediatePropagation(); }, true);
    } else if (!j.user) {
      /* Redirected here from a protected portal URL: open the existing login panel on the right tab. */
      var want = new URLSearchParams(location.search).get('login');
      if ((want === 'customer' || want === 'technician') && link) {
        var tab = document.querySelector('#lg [data-role="' + want + '"]');
        link.click();
        if (tab) tab.click();
      }
    }
  }).catch(function () { /* homepage keeps working without the API */ });
})();
