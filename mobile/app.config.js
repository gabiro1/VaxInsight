const { withAndroidManifest } = require('expo/config-plugins');

module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE;
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (profile) {
    if (!raw) throw new Error('Set EXPO_PUBLIC_API_URL in the selected EAS environment');
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
        (profile === 'preview' && url.hostname.replace(/\.$/, '') === 'vaxinsight-api.onrender.com')) {
      throw new Error('Use a dedicated HTTPS endpoint for this build environment');
    }
  }
  return withAndroidManifest(config, (mod) => {
    mod.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'false';
    return mod;
  });
};
