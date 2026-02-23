/** @type {import('@bacons/apple-targets').Config} */
module.exports = {
  type: "widget",
  name: "PepTrackWidget",
  bundleIdentifier: ".widget",
  deploymentTarget: "16.0",
  frameworks: ["WidgetKit", "SwiftUI"],
  entitlements: {
    "com.apple.security.application-groups": [
      "group.com.peptrack.app.widget"
    ]
  },
  colors: {
    $accent: "#00E676"
  }
};
