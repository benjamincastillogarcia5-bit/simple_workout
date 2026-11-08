const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Migraciones de Drizzle (.sql) y SQLite en web (.wasm).
config.resolver.sourceExts.push('sql');
config.resolver.assetExts.push('wasm');

module.exports = withNativeWind(config, { input: './global.css' });
