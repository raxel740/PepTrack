/** @type {import('@bacons/apple-targets').Config} */
module.exports = {
  type: "widget",
  name: "PepTrackWidget",
  bundleIdentifier: ".PepTrackWidget",
  deploymentTarget: "16.0",
  entitlements: {
    "com.apple.security.application-groups": ["group.com.peptrack.app.widget"],
  },
  frameworks: ["WidgetKit", "SwiftUI"],
};
