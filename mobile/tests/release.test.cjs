const test = require('node:test');
const assert = require('node:assert/strict');
const configure = require('../app.config');
const builds = require('../eas.json').build;
test('store and preview are separate', () => {
  assert.equal(builds.play.android.buildType, 'app-bundle');
  assert.equal(builds.play.distribution, 'store');
  assert.equal(builds.preview.env, undefined);
  process.env.EAS_BUILD_PROFILE = 'preview';
  for (const url of ['', builds.play.env.EXPO_PUBLIC_API_URL, 'http://staging.example']) {
    process.env.EXPO_PUBLIC_API_URL = url;
    assert.throws(() => configure({config:{}}));
  }
  process.env.EXPO_PUBLIC_API_URL = 'https://staging.example/api/v1';
  assert.ok(configure({config:{}}).mods.android.manifest);
});
