/* Local browser state and shareable prefill for BAAQ MARBLE. */
(function (root) {
  'use strict';
  const key = 'baaq-marble.browser.v1';
  function readOpt(search) {
    const value = new URLSearchParams(search).get('opt');
    return value === null ? null : value.split('_').map(name => name.trim()).filter(Boolean).join('\n');
  }
  function load() {
    try {
      const raw = root.localStorage.getItem(key);
      return { available: true, value: raw === null ? null : JSON.parse(raw) };
    } catch {
      return { available: false, value: null };
    }
  }
  function save(value) {
    try { root.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }
  root.MarbleBrowserState = Object.freeze({ readOpt, load, save });
})(globalThis);