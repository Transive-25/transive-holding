/* Temporary waitlist popup while the main servers are being updated (Dec 2026).
   Every call-to-action and form opens this popup instead; leads are posted to LEAD_ENDPOINT. */
(function () {
  if (window.__transiveWaitlist) return; window.__transiveWaitlist = true;
  var LEAD_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzcDSuewi9amPFbTaA6qzryWfSBVCRJGCn0Uy8e7eY2TEsuyMUl--vViTQ3oS7JG7P6/exec';
  var GOLD = '#FFB400';

  var HREF = /(book-a-call|\/start(\/|\?|$)|\/login|sign-?in|sign-?up|register|\/checkout|\/check(\/|\?|$)|\/dashboard|\/account|free-guide|buy\.stripe|checkout\.stripe|calendly|\/pricing\?plan|\/quote)/i;
  var TEXT = /^(let.?s talk|book|start|get started|sign ?up|log ?in|sign ?in|buy|subscribe|choose|continue|get (a |my |your )?(transport )?quote|request|join|prepare my check|try|claim|send it|download|checkout|pay|open workspace|create account|get access|set up)/i;

  function product() {
    var p = location.pathname;
    if (/^\/mentions/.test(p)) return 'Mentions';
    if (/^\/cowork\/studio/.test(p)) return 'Content Studio';
    if (/^\/cowork/.test(p)) return 'Cowork';
    if (/^\/(transport|solution|plants|household|vehicle|equipment|general-freight|packages|fresh-produce|carrier|logistics-os|login|dashboard)/.test(p)) return 'Transport';
    return 'Transive';
  }
  function utm() {
    var q = new URLSearchParams(location.search), o = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { if (q.get(k)) o[k] = q.get(k); });
    return o;
  }
  function label(el) { return ((el && (el.innerText || el.value || el.getAttribute('aria-label'))) || '').trim().replace(/\s+/g, ' ').slice(0, 80); }

  var css = '#tw-wl{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.72);font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '#tw-wl .b{width:100%;max-width:440px;background:#141414;border:1px solid #2a2a2a;border-top:3px solid ' + GOLD + ';border-radius:16px;padding:28px 26px 24px;color:#f2f2f2;box-shadow:0 30px 80px rgba(0,0,0,.6);position:relative}' +
    '#tw-wl h2{margin:0 0 8px;font-size:22px;line-height:1.25;font-weight:700;color:#fff}' +
    '#tw-wl p{margin:0 0 18px;font-size:15px;line-height:1.5;color:#bdbdbd}' +
    '#tw-wl .tag{display:inline-block;background:none;border:0;padding:0;border-radius:0;margin-bottom:12px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:' + GOLD + '}' +
    '#tw-wl label{display:block;font-size:13px;color:#cfcfcf;margin:0 0 6px}' +
    '#tw-wl input{box-sizing:border-box;width:100%;margin:0 0 14px;padding:12px 14px;border-radius:10px;border:1px solid #333;background:#0d0d0d;color:#fff;font-size:15px;outline:none}' +
    '#tw-wl input:focus{border-color:' + GOLD + '}' +
    '#tw-wl button.go{width:100%;padding:13px;border:0;border-radius:10px;background:' + GOLD + ';color:#111;font-size:15px;font-weight:700;cursor:pointer}' +
    '#tw-wl button.go[disabled]{opacity:.6;cursor:wait}' +
    '#tw-wl .x{position:absolute;top:10px;right:12px;background:none;border:0;color:#8a8a8a;font-size:24px;line-height:1;cursor:pointer;padding:6px}' +
    '#tw-wl .err{color:#ff8a65;font-size:13px;margin:-6px 0 12px;min-height:0}' +
    '#tw-wl small{display:block;margin-top:12px;font-size:12px;color:#7d7d7d;text-align:center}';

  function open(src) {
    if (document.getElementById('tw-wl')) return;
    if (!document.getElementById('tw-wl-css')) { var s = document.createElement('style'); s.id = 'tw-wl-css'; s.textContent = css; document.head.appendChild(s); }
    var prod = product();
    var w = document.createElement('div'); w.id = 'tw-wl'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.innerHTML = '<div class="b"><button class="x" aria-label="Close">&times;</button>' +
      '<span class="tag">Transive ' + (prod === 'Transive' ? '' : '· ' + prod) + '</span>' +
      '<h2>We\'re updating the site</h2>' +
      '<p>Sign-ups and bookings are paused for a short while. Leave your name and email and we\'ll email you as soon as we\'re back.</p>' +
      '<form novalidate><label for="tw-n">Name</label><input id="tw-n" name="name" autocomplete="name" required>' +
      '<label for="tw-e">Email</label><input id="tw-e" name="email" type="email" autocomplete="email" required>' +
      '<div class="err"></div><button class="go" type="submit">Notify me</button></form>' +
      '<small>We\'ll only use your email to tell you when we\'re back.</small></div>';
    document.body.appendChild(w);
    var f = w.querySelector('form'), err = w.querySelector('.err'), btn = w.querySelector('.go');
    function close() { w.remove(); document.removeEventListener('keydown', esc, true); }
    function esc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc, true);
    w.querySelector('.x').onclick = close;
    w.addEventListener('click', function (e) { if (e.target === w) close(); });
    setTimeout(function () { w.querySelector('#tw-n').focus(); }, 30);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopPropagation();
      var name = f.name.value.trim(), email = f.email.value.trim();
      if (!name) { err.textContent = 'Please add your name.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Please check your email.'; return; }
      err.textContent = ''; btn.disabled = true; btn.textContent = 'Sending…';
      var lead = Object.assign({ name: name, email: email, product: prod, page: location.pathname + location.search, cta: src.cta || '', target: src.target || '', referrer: document.referrer || '', time: new Date().toISOString() }, utm());
      var body = new URLSearchParams(lead).toString();
      var done = function () {
        w.querySelector('.b').innerHTML = '<button class="x" aria-label="Close">&times;</button><span class="tag">You\'re on the list</span><h2>Thanks, ' + name.replace(/[<>&"]/g, '') + '</h2><p>We\'ll email you at <b style="color:#fff">' + email.replace(/[<>&"]/g, '') + '</b> as soon as we\'re back.</p><button class="go" type="button">Keep browsing</button>';
        w.querySelector('.x').onclick = close; w.querySelector('.go').onclick = close;
      };
      if (!LEAD_ENDPOINT) { console.log('[waitlist] lead', lead); return done(); }
      fetch(LEAD_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
        .then(done).catch(function () { btn.disabled = false; btn.textContent = 'Notify me'; err.textContent = 'Could not send. Please try again.'; });
    });
  }
  window.transiveWaitlist = open;

  function inPopup(el) { return el && el.closest && el.closest('#tw-wl'); }
  window.addEventListener('click', function (e) {
    if (inPopup(e.target)) return;
    var el = e.target.closest && e.target.closest('a,button,[role=button],input[type=submit]');
    if (!el) return;
    var href = el.tagName === 'A' ? (el.getAttribute('href') || '') : '';
    var t = label(el);
    var isSubmit = (el.type === 'submit' && el.form) || (el.tagName === 'BUTTON' && el.form && !el.getAttribute('type'));
    if ((href && HREF.test(href)) || (t && TEXT.test(t)) || isSubmit) {
      e.preventDefault(); e.stopImmediatePropagation();
      open({ cta: t, target: href });
    }
  }, true);
  window.addEventListener('submit', function (e) {
    if (inPopup(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    open({ cta: 'form', target: e.target.getAttribute('action') || '' });
  }, true);
  // Pages reached directly (e.g. /cowork/studio/start or /mentions/check from an old link) open the popup on load.
  if (HREF.test(location.pathname)) {
    var go = function () { open({ cta: 'direct', target: location.pathname }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else setTimeout(go, 600);
  }
})();
