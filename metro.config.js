const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Word files ship inside the app as assets (the built-in company template in assets/templates/).
config.resolver.assetExts.push('docx', 'doc');

// inlineRem: 16 keeps Tailwind's rem-based spacing identical on native and web.
module.exports = withNativeWind(config, { input: './src/global.css', inlineRem: 16 });
