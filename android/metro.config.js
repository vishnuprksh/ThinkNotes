const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Allow Metro to resolve the shared module outside android/
const sharedDir = path.resolve(__dirname, '../shared');

config.watchFolders = [sharedDir];

config.resolver.nodeModulesPaths = [
  path.resolve(__dirname, 'node_modules'),
];

// Make sure shared module files are resolved
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
};

module.exports = config;
