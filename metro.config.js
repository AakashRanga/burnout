const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Exclude Python backend and temp folders from Metro bundle watching
config.resolver.blockList = [/backend\/.*/, /backend\\.*/, /\.tmp-expo\/.*/, /\.tmp-expo\\.*/];

module.exports = config;
