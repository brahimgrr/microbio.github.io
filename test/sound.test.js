const test = require('node:test');
const assert = require('node:assert/strict');

const {
  shouldPlayWrongSound,
  normalizeSoundEnabled,
} = require('../js/sound');

test('shouldPlayWrongSound only plays for incorrect answers when sounds are enabled', () => {
  assert.equal(shouldPlayWrongSound({ soundEnabled: true }, false), true);
  assert.equal(shouldPlayWrongSound({ soundEnabled: true }, true), false);
  assert.equal(shouldPlayWrongSound({ soundEnabled: true }, null), false);
  assert.equal(shouldPlayWrongSound({ soundEnabled: false }, false), false);
});

test('normalizeSoundEnabled defaults to disabled unless explicitly true', () => {
  assert.equal(normalizeSoundEnabled({}), false);
  assert.equal(normalizeSoundEnabled({ soundEnabled: true }), true);
  assert.equal(normalizeSoundEnabled({ soundEnabled: false }), false);
});
