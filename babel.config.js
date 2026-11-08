module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    // Las migraciones de Drizzle se importan como texto.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
