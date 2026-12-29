'use strict';
const portal = document.getElementById('portal');
const status = document.getElementById('status');
const message = document.getElementById('message');
const retry = document.getElementById('retry');
const install = document.getElementById('install');
const ios = document.getElementById('ios');

const expectedHost = 'https://dipakanupam23-pixel.github.io';
const allowedChildOrigin = /^https:\/\/(?:script\.google\.com|script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/;
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isAppleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let deferredPrompt;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  if (!isStandalone) install.hidden = false;
});
install.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  await deferredPrompt.prompt();
  deferredPrompt = null;
  install.hidden = true;
});
window.addEventListener('appinstalled', () => { install.hidden = true; });
ios.hidden = !isAppleMobile || isStandalone;

function startPilot() {
  portal.hidden = true;
  status.hidden = false;
  retry.hidden = true;
  if (window.top !== window.self || location.origin !== expectedHost) {
    message.textContent = 'Open this launcher directly from the approved GitHub Pages address.';
    return;
  }
  if (!CFT_PILOT_URL) {
    message.textContent = 'Full-screen pilot is awaiting configuration. Your existing alumni portal is still available.';
    return;
  }
  let target;
  try {
    target = new URL(CFT_PILOT_URL);
    if (target.protocol !== 'https:' || target.hostname !== 'script.google.com' ||
        !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(target.pathname)) throw Error();
    target.searchParams.set('embed', '1');
  } catch (_) {
    message.textContent = 'Invalid pilot address. Please contact the administrator.';
    return;
  }
  message.textContent = 'Preparing secure app connection…';
  portal.src = target.href;
  const timer = setTimeout(() => {
    if (!portal.hidden) return;
    message.textContent = 'The secure app connection is not ready. Try again or open the existing portal.';
    retry.hidden = false;
  }, 18000);

  function fromPortal(source) {
    try {
      let w = source;
      for (let i = 0; i < 6 && w && w !== window; i++) {
        if (w === portal.contentWindow) return true;
        w = w.parent;
      }
    } catch (_) {}
    return false;
  }

  let handshake = null;
  window.addEventListener('message', event => {
    if (!allowedChildOrigin.test(event.origin) || !fromPortal(event.source)) return;
    const data = event.data;
    if (!data || typeof data.nonce !== 'string' || !/^[a-f0-9]{32}$/.test(data.nonce)) return;
    if (data.type === 'CFT_EMBED_HELLO') {
      handshake = {source:event.source, origin:event.origin, nonce:data.nonce};
      event.source.postMessage({type:'CFT_EMBED_ACK', nonce:data.nonce}, event.origin);
    } else if (data.type === 'CFT_EMBED_READY' && handshake &&
        event.source === handshake.source && event.origin === handshake.origin &&
        data.nonce === handshake.nonce) {
      clearTimeout(timer);
      portal.hidden = false;
      status.hidden = true;
    }
  });
}
retry.addEventListener('click', () => location.reload());
startPilot();
