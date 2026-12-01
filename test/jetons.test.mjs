import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireJetons, identifierOutil, outilAutorise, jetonRecu, jetonsActifs } from '../outils/jetons.mjs';
import { lireConfiguration } from '../outils/config.mjs';

const K = 'k'.repeat(32), C = 'c'.repeat(40);

test('MATRIX_TOKENS : paires outil=jeton du registre de Norma', () => {
  const { jetons, erreurs } = lireJetons(`keystone=${K}, codex=${C}\n`);
  assert.deepEqual(erreurs, []);
  assert.deepEqual([...jetons.keys()], ['keystone', 'codex']);
  assert.deepEqual(lireJetons('').jetons.size, 0);
  assert.match(lireJetons(`bidon=${K}`).erreurs[0], /outil inconnu/);
  assert.match(lireJetons(`matrix=${K}`).erreurs[0], /outil inconnu/);
  assert.match(lireJetons('keystone=court').erreurs[0], /32 caractères/);
  assert.match(lireJetons(`keystone=${K},keystone=${C}`).erreurs[0], /deux jetons/);
  assert.match(lireJetons(`keystone=${K},codex=${K}`).erreurs[0], /déjà celui/);
  assert.match(lireJetons('keystone').erreurs[0], /outil=jeton/);
  // Aucun jeton dans les messages.
  assert.ok(lireJetons(`keystone=${K},codex=${K}`).erreurs.every(e => !e.includes(K)));
});

test('identification : l’outil par son jeton, l’ancien jeton unique seulement sans MATRIX_TOKENS', () => {
  const jetons = lireJetons(`keystone=${K},codex=${C}`).jetons;
  assert.deepEqual(identifierOutil(C, { jetons, token: '' }), { outil: 'codex' });
  assert.equal(identifierOutil('ancien', { jetons, token: 'ancien' }), null);
  assert.equal(identifierOutil('', { jetons, token: '' }), null);
  assert.deepEqual(identifierOutil('ancien', { jetons: new Map(), token: 'ancien' }), { outil: null });
  assert.equal(identifierOutil('faux', { jetons: new Map(), token: 'ancien' }), null);
  assert.equal(jetonsActifs({ jetons: new Map(), token: '' }), false);
  assert.equal(jetonRecu({ authorization: 'Bearer abc' }), 'abc');
  assert.equal(jetonRecu({ 'x-matrix-token': 'xyz' }), 'xyz');
});

test('un outil n’agit que pour lui-même', () => {
  assert.equal(outilAutorise({ outil: 'arche' }, ''), 'arche');
  assert.equal(outilAutorise({ outil: 'arche' }, 'arche'), 'arche');
  assert.throws(() => outilAutorise({ outil: 'arche' }, 'keystone'), e => e.code === 403 && /n’agit que pour arche/.test(e.message));
  assert.equal(outilAutorise({ outil: null }, 'keystone'), 'keystone');   // ancien jeton : l'outil nommé fait foi
});

test('configuration : MATRIX_TOKENS invalide arrête, MATRIX_TOKEN seul ou ignoré avertit', () => {
  assert.match(lireConfiguration({ MATRIX_TOKENS: 'bidon=x' }).erreurs.join(), /outil inconnu/);
  const seul = lireConfiguration({ MATRIX_TOKEN: 'ancien' });
  assert.equal(seul.config.token, 'ancien');
  assert.ok(seul.avertissements.some(a => /jeton unique/.test(a)));
  const deux = lireConfiguration({ MATRIX_TOKEN: 'ancien', MATRIX_TOKENS: `vigie=${K}` });
  assert.deepEqual([deux.erreurs, deux.config.token, deux.config.jetons.get('vigie')], [[], '', K]);
  assert.ok(deux.avertissements.some(a => /ignoré/.test(a)));
});
