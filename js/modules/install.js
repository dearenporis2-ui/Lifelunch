let installEvent = null;
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function refresh() {
  document.querySelectorAll('[data-install-panel]').forEach(panel => { panel.hidden = standalone(); });
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); installEvent = event; refresh();
});
window.addEventListener('appinstalled', () => { installEvent = null; refresh(); });

export function installPanel(language) {
  const fr = language === 'fr';
  return `<section class="language-settings" data-install-panel ${standalone() ? 'hidden' : ''}>
    <div><span class="section-kicker">${fr ? 'APPLICATION' : 'APP'}</span>
    <h2>${fr ? 'Installer LifeLaunch' : 'Install LifeLaunch'}</h2>
    <p>${fr ? 'Ajoutez LifeLaunch à votre écran d’accueil pour le retrouver facilement.' : 'Add LifeLaunch to your home screen for quick access.'}</p></div>
    <button type="button" class="btn primary" data-install-app data-language="${fr ? 'fr' : 'en'}">${fr ? 'Installer l’application' : 'Install app'}</button>
  </section>`;
}

const SUGGESTION_KEY = 'lifelaunch.installSuggestionSeen';
export function suggestInstall(language) {
  if (standalone() || document.querySelector('dialog[open], .language-setup-overlay, .preview-overlay, .tutorial-overlay, .celebration-overlay')) return;
  try { if (localStorage.getItem(SUGGESTION_KEY)) return; } catch { return; }
  const fr = language === 'fr';
  const dialog = document.createElement('dialog');
  dialog.className = 'install-help install-suggestion';
  dialog.setAttribute('aria-labelledby', 'install-suggestion-title');
  dialog.innerHTML = `<img src="assets/logo/app-white-192.png" alt="" width="68" height="68">
    <span class="section-kicker">LIFELAUNCH</span>
    <h2 id="install-suggestion-title">${fr ? 'Gardez LifeLaunch à portée de main' : 'Keep LifeLaunch close'}</h2>
    <p>${fr ? 'Installez l’application sur votre appareil pour la retrouver facilement.' : 'Install the app on your device for quick access to your lessons and progress.'}</p>
    <div class="install-suggestion-actions">
      <button type="button" class="btn primary" data-install-app data-language="${fr ? 'fr' : 'en'}">${fr ? 'Installer l’application' : 'Install app'}</button>
      <button type="button" class="btn ghost" data-install-later>${fr ? 'Pas maintenant' : 'Not now'}</button>
    </div>`;
  document.body.append(dialog);
  const close = () => dialog.close();
  dialog.querySelector('[data-install-later]').addEventListener('click', close);
  dialog.querySelector('[data-install-app]').addEventListener('click', close);
  dialog.addEventListener('close', () => {
    try { localStorage.setItem(SUGGESTION_KEY, '1'); } catch { /* storage unavailable */ }
    dialog.remove();
  }, { once: true });
  dialog.showModal();
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-install-app]');
  if (!button) return;
  if (installEvent) {
    const prompt = installEvent; installEvent = null;
    try { await prompt.prompt(); await prompt.userChoice; return; } catch { /* show manual steps */ }
  }
  const fr = button.dataset.language === 'fr';
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const steps = ios
    ? (fr ? 'Dans Safari, touchez Partager, puis Sur l’écran d’accueil et Ajouter.' : 'In Safari, tap Share, then Add to Home Screen and Add.')
    : (fr ? 'Ouvrez le menu du navigateur et cherchez Installer l’application ou Ajouter à l’écran d’accueil.' : 'Open your browser menu and look for Install app or Add to Home screen.');
  const dialog = document.createElement('dialog');
  dialog.className = 'install-help';
  dialog.innerHTML = `<h2>${fr ? 'Installer LifeLaunch' : 'Install LifeLaunch'}</h2><p>${steps}</p><p>${fr ? 'Les options varient selon le navigateur.' : 'Available options depend on your browser.'}</p><form method="dialog"><button class="btn primary">${fr ? 'Compris' : 'Got it'}</button></form>`;
  document.body.append(dialog);
  dialog.addEventListener('close', () => { dialog.remove(); button.focus(); }, { once: true });
  dialog.showModal();
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url)).catch(error => console.warn('LifeLaunch offline setup unavailable', error));
  });
}
