module.exports = function (api) {
  api.cache(true)
  return {
    // babel-preset-expo (SDK 58) adds the react-native-worklets Babel plugin
    // automatically for react-native-reanimated 4, so no manual plugin entry.
    presets: ['babel-preset-expo'],
  }
}
