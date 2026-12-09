(() => {
  const host = typeof window === 'object' ? window : null;
  const managed = document.currentScript?.dataset?.blueprintManaged === 'true' || document.currentScript?.dataset?.manualInit === 'true';
  if (managed && host?.TransiveBlueprintCheckout) return;
  let current;
  function mount() {
    current?.dispose();
    let disposed = false;
    const abort = typeof AbortController === 'function' ? new AbortController() : null;
    const listeners = [];
    const on = (target, name, listener) => { target.addEventListener(name, listener); listeners.push(() => target.removeEventListener?.(name, listener)); };
    const onGlobal = (name, listener) => { addEventListener(name, listener); listeners.push(() => { if (typeof removeEventListener === 'function') removeEventListener(name, listener); }); };
    const controller = { dispose() { if (disposed) return; disposed = true; abort?.abort(); for (const remove of listeners) remove(); } };
    current = controller;
    controller.ready = (async () => {
  const status = document.querySelector('[data-checkout-status]');
  const setStatus = text => { if (!disposed && status) status.textContent = text; };
  const setButtonLabel = (button, text) => { if (disposed) return; (button.querySelector('[data-checkout-text]') || button).textContent = text; };
  const buttons = [...document.querySelectorAll('[data-blueprint-checkout]')];
  const requiresLive = Boolean(document.querySelector('[data-checkout-required-mode="live"]')) || buttons.some(button => button.dataset.checkoutRequiredMode === 'live');
  const availableButtons = new Set();
  let modeUnavailable = false;
  let resetResultForMode = () => {};
  const liveUnavailableMessage = 'Checkout is temporarily unavailable. Please try again later. If you already paid, do not pay again.';
  const attemptKey = slug => `blueprint-attempt:${slug}`;
  const orderKey = id => `blueprint-order:${id}`;
  let starting = false;
  let testOnly = true;
  const recoveryForm = document.querySelector('[data-checkout-recovery]');
  let recoveryAvailable = false;
  let hidePaidChrome = false;
  const updateRecovery = available => { if (typeof available === 'boolean') recoveryAvailable = available; if (recoveryForm && !disposed) recoveryForm.hidden = modeUnavailable || !recoveryAvailable || hidePaidChrome; };
  const requireMode = result => {
    if (!requiresLive || (!modeUnavailable && result?.testOnly === false && result?.mock === false && result?.fixtureDownloads === false)) return;
    modeUnavailable = true;
    buttons.forEach(button => { button.disabled = true; });
    updateRecovery(false);
    resetResultForMode();
    setStatus(liveUnavailableMessage);
    throw Object.assign(new Error(liveUnavailableMessage), { code: 'checkout_mode_unavailable' });
  };
  if (recoveryForm) {
    recoveryForm.hidden = true;
    on(recoveryForm, 'submit', async event => {
      event.preventDefault();
      const button = recoveryForm.querySelector('button');
      const message = recoveryForm.querySelector('[data-recovery-status]');
      if (disposed || (requiresLive && (!recoveryAvailable || modeUnavailable))) return;
      button.disabled = true;
      try {
        const result = await api('/api/blueprints/orders/recover', { email: recoveryForm.querySelector('[name="email"]').value });
        if (!disposed) message.textContent = result.message;
      } catch { if (!disposed) message.textContent = 'Download recovery is temporarily unavailable. Please try again. Do not pay again.'; }
      finally { if (!disposed) button.disabled = modeUnavailable; }
    });
  }
  async function api(path, input) {
    const response = await fetch(path, input ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), cache: 'no-store', ...(abort ? { signal: abort.signal } : {}) } : { cache: 'no-store', ...(abort ? { signal: abort.signal } : {}) });
    let result;
    try { result = await response.json(); } catch { throw new Error('Checkout is temporarily unavailable. Please try again.'); }
    if (disposed) throw new Error('Checkout view changed.');
    if (!response.ok) throw Object.assign(new Error(result?.message || 'Checkout is unavailable.'), { code: result?.error });
    // Release pages require affirmative live, non-mock, approved-delivery identity
    // on every successful JSON response before using any payment or access data.
    requireMode(result);
    return result;
  }
  const randomAttempt = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), byte => byte.toString(16).padStart(2, '0')).join('');
  const slugs = [...new Set(buttons.map(button => button.dataset.productSlug))];
  for (const slug of slugs) {
    const related = buttons.filter(button => button.dataset.productSlug === slug);
    const purchaseRoute = slug === 'cowork-workflow-blueprint' ? '/cowork/marketing/blueprint/purchase' : null;
    if (purchaseRoute && location.pathname.replace(/\/$/, '') !== purchaseRoute) {
      related.forEach(button => {
        button.disabled = false;
        if (button.dataset.checkoutLabel) setButtonLabel(button, button.dataset.checkoutLabel);
        on(button, 'click', () => location.assign(purchaseRoute));
      });
      continue;
    }
    related.forEach(button => { button.disabled = true; });
    let sourceQuery='';
    if(slug==='cowork-workflow-blueprint'&&location.pathname==='/cowork/marketing/blueprint/purchase'){try{const source=JSON.parse(sessionStorage.getItem('cowork:source:v1')||'{}'),q=new URLSearchParams();for(const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'])if(typeof source[key]==='string')q.set(key,source[key]);if(source.referrerHost)q.set('source_referrer_host',source.referrerHost);if(source.metaClickIdPresent)q.set('meta_click_present','true');q.set('entry','purchase');sourceQuery='?'+q.toString();}catch{}}
    api(`/api/blueprints/${encodeURIComponent(slug)}`+sourceQuery).then(result => {

      testOnly = result.testOnly !== false;
      updateRecovery(result.recoveryAvailable === true);
      const price = `US$${(result.product.amountMinor / 100).toFixed(2).replace(/\.00$/, '')}`;
      related.forEach(button => { if (result.available) availableButtons.add(button); button.disabled = !result.available; if (result.available) setButtonLabel(button, (!testOnly && /\btest\b/i.test(button.dataset.checkoutLabel || '') ? 'Continue to checkout' : button.dataset.checkoutLabel) || (result.mock ? `Try test checkout · ${price}` : testOnly ? `Open Stripe test checkout · ${price}` : `Continue to checkout · ${price}`)); });
      const cancelled = new URLSearchParams(location.search).get('checkout') === 'cancelled';
      if (cancelled || status?.dataset?.checkoutStatusMode !== 'errors-only' || !result.available) setStatus((cancelled ? 'Checkout cancelled. Nothing was charged. You can resume using the button. ' : '') + result.message);
      else setStatus('');
    }).catch(error => setStatus(error.message));
    related.forEach(button => on(button, 'click', async () => {
      if (disposed || starting || (requiresLive && (modeUnavailable || !availableButtons.has(button)))) return;
      starting = true; buttons.forEach(item => { item.disabled = true; });
      let redirecting = false;
      try {
        // Verify browser storage before creating a checkout so recovery credentials are not lost.
        sessionStorage.setItem('blueprint-storage-check', 'ok'); sessionStorage.removeItem('blueprint-storage-check');
        let attemptId = sessionStorage.getItem(attemptKey(slug));
        if (!attemptId) { attemptId = randomAttempt(); sessionStorage.setItem(attemptKey(slug), attemptId); }
        setStatus(testOnly ? 'Preparing your test checkout…' : 'Preparing your secure checkout…');
        const result = await api(`/api/blueprints/${encodeURIComponent(slug)}/checkout`, { attemptId });
        sessionStorage.setItem(orderKey(result.sessionId), JSON.stringify({ sessionId: result.sessionId, accessToken: result.accessToken, slug }));
        const target = new URL(result.url, location.origin);
        if (!(target.origin === location.origin || (target.protocol === 'https:' && target.hostname === 'checkout.stripe.com' && !target.port && !target.username && !target.password))) throw new Error('Checkout address could not be verified. Do not pay again.');
        redirecting = true; location.assign(target.href);
      } catch (error) {
        if (error.code === 'attempt_expired') sessionStorage.removeItem(attemptKey(slug));
        setStatus(error.name === 'SecurityError' || error.name === 'QuotaExceededError' ? 'Enable browser session storage before starting checkout so your download access can be saved.' : error.message);
      } finally {
        if (!disposed && !redirecting) { starting = false; buttons.forEach(item => { item.disabled = requiresLive && (modeUnavailable || !availableButtons.has(item)); }); }
      }
    }));
  }
  onGlobal('pageshow', event => { if (event.persisted) location.reload(); });

  const resultRoot = document.querySelector('[data-checkout-result]') || document.querySelector('[data-result-root]');
  if (!resultRoot) return;
  const minimalResult = resultRoot.dataset?.resultMinimal === 'true';
  const resultTitle = document.querySelector('[data-result-title]');
  const fileList = document.querySelector('[data-result-files]');
  const retry = document.querySelector('[data-checkout-recheck]');
  const back = document.querySelector('[data-product-back]');
  const support = document.querySelector('[data-result-support]');
  const followup = document.querySelector('[data-result-followup]');
  const showResultState = ready => {
    hidePaidChrome = minimalResult && ready;
    resultTitle.hidden = hidePaidChrome;
    if (status) status.hidden = hidePaidChrome;
    retry.hidden = hidePaidChrome;
    if (support) support.hidden = hidePaidChrome;
    if (followup) followup.hidden = !ready;
    updateRecovery();
  };
  resetResultForMode = () => { fileList.replaceChildren(); showResultState(false); resultTitle.textContent = 'Download unavailable'; };
  fileList.replaceChildren();
  showResultState(false);
  resultTitle.textContent = 'Checking your payment';
  const brand = location.pathname.startsWith('/mentions/') ? 'mentions' : 'cowork';
  const blueprintFileName = 'Transive-Cowork-Blueprint.pdf';
  const isPdf = type => typeof type === 'string' && type.split(';', 1)[0].trim().toLowerCase() === 'application/pdf';
  document.body.dataset.brand = brand;
  if (back) back.href = brand === 'cowork' ? '/cowork/marketing/blueprint/purchase' : '/mentions/blueprint';
  let id = new URLSearchParams(location.search).get('session_id');
  let order;
  const buyerDashboardPath = '/cowork/marketing/blueprint/dashboard';
  function offerBuyerLogin() {
    if (disposed || brand !== 'cowork') return;
    fileList.replaceChildren(); showResultState(false);
    const item=document.createElement('li'),link=document.createElement('a');
    link.href=buyerDashboardPath;link.className='bp-button';link.textContent='Log in to your dashboard';item.append(link);fileList.append(item);
    setStatus('Log in with the email used at checkout to access your purchase. If that email was mistyped, contact support with your payment receipt. Do not pay again.');
  }
  if (recoveryForm) api('/api/blueprints/' + (brand === 'cowork' ? 'cowork-workflow-blueprint' : 'ai-search-visibility-blueprint')).then(result => { updateRecovery(result.recoveryAvailable === true && result.buyerVerificationRequired !== true); if (result.buyerVerificationRequired === true && (!order || !order.accessToken)) offerBuyerLogin(); }).catch(() => {});
  let pendingRecovery;
  try { pendingRecovery = sessionStorage.getItem('blueprint-recovery-pending'); sessionStorage.removeItem('blueprint-recovery-pending'); } catch { /* Existing error guidance handles unavailable storage. */ }
  const recoveryToken = new URLSearchParams((location.hash || '').slice(1)).get('recovery') || pendingRecovery;
  if (recoveryToken) {
    // Remove the secret fragment from the visible/history address before network work.
    history.replaceState(null, '', location.pathname + location.search);
    try {
      sessionStorage.setItem('blueprint-storage-check', 'ok'); sessionStorage.removeItem('blueprint-storage-check');
      const recovered = await api('/api/blueprints/orders/redeem', { token: recoveryToken });
      id = recovered.sessionId;
      sessionStorage.setItem(orderKey(id), JSON.stringify(recovered));
      history.replaceState(null, '', location.pathname + '?session_id=' + encodeURIComponent(id));
    } catch (error) {
      if (disposed) return;
      showResultState(false);
      resultTitle.textContent = 'Download link could not be used';
      setStatus(error.message + ' Request a new download email. Do not pay again.');
      retry.hidden = true; return;
    }
  }
  try { order = JSON.parse(sessionStorage.getItem(orderKey(id)) || 'null'); } catch { /* Handled below without inventing entitlement. */ }
  if (!id || !order || order.sessionId !== id || !order.accessToken) {
    showResultState(false);
    resultTitle.textContent = 'Checkout access is unavailable';
    setStatus('Return using the same browser tab that started checkout. This page cannot confirm a payment or unlock files by its URL alone. Do not make another payment to regain access.');
    retry.hidden = true; return;
  }
  let verifying = false;
  async function verify() {
    if (disposed || verifying) return;
    verifying = true; showResultState(false); retry.disabled = true; fileList.replaceChildren(); setStatus('Verifying payment with the checkout server…');
    try {
      const result = await api('/api/blueprints/orders/verify', { sessionId: id, accessToken: order.accessToken });
      if (brand === 'cowork' && result.paid === true && result.buyerVerificationRequired === true) {
        fileList.replaceChildren(); showResultState(false); resultTitle.textContent='Your purchase is complete';
        setStatus('Preparing the code for the email you used at checkout…');
        const pending=await api('/api/blueprints/buyer/checkout-start',{sessionId:id,accessToken:order.accessToken});
        if(pending.accepted!==true || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(pending.challengeId||'') ||
          !Number.isFinite(pending.expiresInSeconds) || pending.expiresInSeconds<0 || pending.expiresInSeconds>300 ||
          !Number.isFinite(pending.resendAfterSeconds) || pending.resendAfterSeconds<0 || pending.resendAfterSeconds>300 ||
          typeof pending.emailHint!=='string' || !pending.emailHint || pending.emailHint.length>254)throw Error('Your sign-in code could not be prepared. Try again or use dashboard sign-in.');
        // Only a display hint and non-secret challenge identifier cross the page
        // transition. The HttpOnly cookie is still required by pending/verify.
        sessionStorage.setItem('blueprint-buyer-pending',JSON.stringify({accepted:true,challengeId:pending.challengeId,
          expiresInSeconds:pending.expiresInSeconds,resendAfterSeconds:pending.resendAfterSeconds,emailHint:pending.emailHint,
          testOnly:pending.testOnly,mock:pending.mock,fixtureDownloads:pending.fixtureDownloads,createdAt:Date.now()}));
        if (typeof location.replace === 'function') location.replace(buyerDashboardPath); else location.assign(buyerDashboardPath);
        return;
      }
      const resultFiles = result.files || [];
      if (brand === 'cowork' && resultFiles.length && (!Array.isArray(resultFiles) || resultFiles.length !== 1 || resultFiles[0]?.fileId !== 'blueprint' || resultFiles[0]?.fileName !== blueprintFileName || !isPdf(resultFiles[0]?.type))) throw Error('Your blueprint download could not be verified.');
      resultTitle.textContent = result.paid ? (result.testOnly === false ? 'Your purchase is complete' : 'Your test checkout is complete') : result.status === 'expired' ? 'Checkout expired' : result.status === 'revoked' ? 'Download access unavailable' : 'Payment has not been confirmed';
      setStatus(result.message + (result.fixtureDownloads ? ' These downloads are demonstration fixtures, not the final paid product.' : result.mock ? ' These are the approved product files from a no-charge development checkout.' : ''));
      if (!minimalResult) document.querySelector('[data-result-product]').textContent = result.productName;
      showResultState(result.paid === true && result.deliveryReady !== false && resultFiles.length > 0);
      for (const file of resultFiles) {
        const item = document.createElement('li');
        const button = document.createElement('button'); button.type = 'button'; button.className = 'bp-button'; setButtonLabel(button, brand === 'cowork' ? 'Download your blueprint (PDF)' : `Download ${file.fileName}`);
        on(button, 'click', async () => {
          if (disposed || modeUnavailable) return;
          button.disabled = true;
          try {
            const response = await fetch('/api/blueprints/orders/download', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: id, accessToken: order.accessToken, fileId: file.fileId }), cache: 'no-store', ...(abort ? { signal: abort.signal } : {}) });
            if (disposed) return;
            if (!response.ok) { const error = await response.json(); throw new Error(error.message || 'Download unavailable.'); }
            const downloadMode = requiresLive ? {
              testOnly: response.headers?.get('X-Blueprint-Test-Only') !== 'false',
              mock: response.headers?.get('X-Blueprint-Mock') !== 'false',
              fixtureDownloads: response.headers?.get('X-Blueprint-Fixture-Downloads') !== 'false',
            } : null;
            requireMode(downloadMode);
            if (brand === 'cowork' && !isPdf(response.headers?.get('Content-Type'))) throw Error('Your blueprint download could not be verified.');
            const bytes = await response.blob();
            if (disposed) return;
            requireMode(downloadMode);
            const url = URL.createObjectURL(bytes);
            const link = document.createElement('a'); link.href = url; link.download = brand === 'cowork' ? blueprintFileName : file.fileName; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
            setStatus(result.mock ? 'Download started. No payment or email was sent.' : result.testOnly !== false ? 'Download started. This was a test payment; no real charge was taken.' : 'Download started. Keep your blueprint for your records.');
          } catch (error) { if (!disposed) { showResultState(false); resultTitle.textContent = 'Download unavailable'; setStatus(error.message + ' Do not pay again.'); } }
          finally { if (!disposed) button.disabled = modeUnavailable; }
        });
        item.append(button); fileList.append(item);
      }
      if (result.status === 'expired') sessionStorage.removeItem(attemptKey(order.slug));
    } catch (error) { if (!disposed) { showResultState(false); resultTitle.textContent = 'Download unavailable'; setStatus(error.message + ' Do not pay again.'); } }
    finally { verifying = false; if (!disposed) retry.disabled = false; }
  }
  on(retry, 'click', verify);
  verify();

    })();
    return controller;
  }
  if (host) {
    host.TransiveBlueprintCheckout?.dispose();
    host.TransiveBlueprintCheckout = { mount, dispose: () => current?.dispose() };
  }
  if (managed) return;
  return mount().ready;
})();
