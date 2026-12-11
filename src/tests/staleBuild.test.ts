import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './domHarness';
import { isStaleBuildError, reloadForNewVersion } from '../utils/staleBuild';

/** Página aberta antes de uma publicação: recarrega uma vez quando falta um arquivo de código, e nunca em laço. */
beforeEach(() => sessionStorage.clear());

test('reconhece a falha de carregar código, nos textos do Chromium, do Firefox e do Safari, e não outros erros', () => {
  for (const message of [
    'Failed to fetch dynamically imported module: https://site/assets/ScreenDesembola-abc.js',
    'error loading dynamically imported module',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/desembola-1.css',
  ]) assert.ok(isStaleBuildError(new TypeError(message)), message);
  assert.ok(!isStaleBuildError(new Error('Cannot read properties of undefined')));
  assert.ok(!isStaleBuildError(undefined));
});

test('recarrega uma vez; uma segunda falha logo depois não recarrega de novo', () => {
  let reloads = 0;
  const reload = () => { reloads++; };
  const now = Date.now();
  assert.equal(reloadForNewVersion(now, reload), true);
  assert.equal(reloadForNewVersion(now + 2000, reload), false);
  assert.equal(reloads, 1);
  // Bem depois, numa nova publicação, vale de novo.
  assert.equal(reloadForNewVersion(now + 120000, reload), true);
  assert.equal(reloads, 2);
});

test('sem armazenamento da sessão, não recarrega: não há como evitar o laço', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')!;
  Object.defineProperty(globalThis, 'sessionStorage', { get: () => { throw new Error('bloqueado'); }, configurable: true });
  try {
    let reloads = 0;
    assert.equal(reloadForNewVersion(Date.now(), () => { reloads++; }), false);
    assert.equal(reloads, 0);
  } finally {
    Object.defineProperty(globalThis, 'sessionStorage', original);
  }
});
