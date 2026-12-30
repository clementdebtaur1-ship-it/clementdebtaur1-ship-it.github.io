/*
 * ZoltroGame Progress SDK — à ajouter uniquement aux jeux dont tu contrôles le code.
 * Le parent ZoltroGame reçoit déjà les messages suivants :
 *   zoltro-game-progress-save
 *   zoltro-game-progress-load-request
 *   zoltro-game-progress-load
 */
(function (global) {
  'use strict';

  if (global.parent === global) return;

  const ALLOWED_PARENT_ORIGINS = new Set([
    'https://zoltrogame.com',
    'https://www.zoltrogame.com'
  ]);

  let parentOrigin = 'https://zoltrogame.com';
  try {
    const referrerOrigin = new URL(document.referrer).origin;
    if (ALLOWED_PARENT_ORIGINS.has(referrerOrigin)) parentOrigin = referrerOrigin;
  } catch (_) {
    // Utilise le domaine principal lorsque le navigateur masque le referrer.
  }

  let hasReceivedSave = false;
  let latestSave = null;
  const restoreListeners = new Set();

  function requestLoad() {
    global.parent.postMessage({ type: 'zoltro-game-progress-load-request' }, parentOrigin);
  }

  function save(data) {
    if (!data || typeof data !== 'object') return false;
    let serialized;
    try {
      serialized = JSON.stringify(data);
    } catch (_) {
      return false;
    }
    if (!serialized || serialized.length > 120000) return false;
    global.parent.postMessage({
      type: 'zoltro-game-progress-save',
      saveData: JSON.parse(serialized)
    }, parentOrigin);
    return true;
  }

  global.addEventListener('message', function (event) {
    if (event.source !== global.parent || !ALLOWED_PARENT_ORIGINS.has(event.origin)) return;
    if (!event.data || event.data.type !== 'zoltro-game-progress-load') return;

    latestSave = event.data.saveData && typeof event.data.saveData === 'object'
      ? event.data.saveData
      : null;
    hasReceivedSave = true;
    restoreListeners.forEach(function (listener) {
      try { listener(latestSave); } catch (error) { console.error('ZoltroProgress restore:', error); }
    });
  });

  global.ZoltroProgress = Object.freeze({
    save: save,
    requestLoad: requestLoad,
    onRestore: function (callback) {
      if (typeof callback !== 'function') return function () {};
      restoreListeners.add(callback);
      if (hasReceivedSave) callback(latestSave);
      return function () { restoreListeners.delete(callback); };
    },
    getLastSave: function () { return hasReceivedSave ? latestSave : null; }
  });

  // Le lecteur parent envoie également une demande au chargement de l'iframe.
  // Cet appel couvre les cas où le SDK est chargé après cet événement.
  requestLoad();
})(window);
