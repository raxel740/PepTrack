#!/usr/bin/env node
/**
 * EAS Build Configuration Validator for PepTrack
 * Run: node scripts/validate-eas-build.js
 * Checks all iOS/Android requirements before running `eas build`
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
let errors = [];
let warnings = [];
let passed = [];

function check(label, fn) {
  try {
    const result = fn();
    if (result === true) {
      passed.push(label);
    }
  } catch (e) {
    errors.push(`${label}: ${e.message}`);
  }
}

function warn(label, msg) {
  warnings.push(`${label}: ${msg}`);
}

// ─── 1. app.json validation ───
check('app.json exists', () => {
  const p = path.join(ROOT, 'app.json');
  if (!fs.existsSync(p)) throw new Error('app.json not found');
  return true;
});

const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
const expo = appJson.expo || {};

check('app.json: name defined', () => {
  if (!expo.name) throw new Error('expo.name is missing');
  return true;
});

check('app.json: slug defined', () => {
  if (!expo.slug) throw new Error('expo.slug is missing');
  return true;
});

check('app.json: version defined', () => {
  if (!expo.version) throw new Error('expo.version is missing');
  return true;
});

check('app.json: scheme defined', () => {
  if (!expo.scheme) throw new Error('expo.scheme is missing (required for deep linking)');
  return true;
});

check('app.json: owner defined', () => {
  if (!expo.owner) throw new Error('expo.owner is missing (required for EAS)');
  return true;
});

check('app.json: EAS projectId defined', () => {
  const pid = expo.extra?.eas?.projectId;
  if (!pid) throw new Error('expo.extra.eas.projectId is missing');
  return true;
});

// ─── 2. iOS config ───
check('iOS: bundleIdentifier defined', () => {
  if (!expo.ios?.bundleIdentifier) throw new Error('expo.ios.bundleIdentifier is missing');
  if (!/^[a-zA-Z][a-zA-Z0-9.]*$/.test(expo.ios.bundleIdentifier)) {
    throw new Error(`Invalid bundleIdentifier format: ${expo.ios.bundleIdentifier}`);
  }
  return true;
});

check('iOS: supportsTablet defined', () => {
  if (expo.ios?.supportsTablet === undefined) {
    throw new Error('expo.ios.supportsTablet should be explicitly set');
  }
  return true;
});

// ─── 3. Android config ───
check('Android: package defined', () => {
  if (!expo.android?.package) throw new Error('expo.android.package is missing');
  return true;
});

// ─── 4. Updates config ───
check('Updates: URL is EAS format', () => {
  const url = expo.updates?.url || '';
  if (url && !url.includes('u.expo.dev')) {
    throw new Error(`updates.url should point to https://u.expo.dev/... (found: ${url})`);
  }
  return true;
});

check('Updates: runtimeVersion policy defined', () => {
  if (!expo.runtimeVersion) throw new Error('runtimeVersion is missing');
  return true;
});

// ─── 5. Icon & Asset Validation ───
function checkImage(label, relPath, requirements) {
  check(label, () => {
    const fullPath = path.join(ROOT, relPath);
    if (!fs.existsSync(fullPath)) throw new Error(`File not found: ${relPath}`);

    // Read PNG header to get dimensions
    const buf = fs.readFileSync(fullPath);
    if (buf[0] !== 0x89 || buf[1] !== 0x50) throw new Error(`${relPath} is not a valid PNG`);

    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const bitDepth = buf[24];
    const colorType = buf[25];

    if (requirements.minWidth && width < requirements.minWidth) {
      throw new Error(`${relPath}: width ${width}px < required ${requirements.minWidth}px`);
    }
    if (requirements.minHeight && height < requirements.minHeight) {
      throw new Error(`${relPath}: height ${height}px < required ${requirements.minHeight}px`);
    }
    if (requirements.exactWidth && width !== requirements.exactWidth) {
      throw new Error(`${relPath}: width ${width}px != required ${requirements.exactWidth}px`);
    }
    if (requirements.exactHeight && height !== requirements.exactHeight) {
      throw new Error(`${relPath}: height ${height}px != required ${requirements.exactHeight}px`);
    }
    if (requirements.square && width !== height) {
      throw new Error(`${relPath}: must be square (${width}x${height})`);
    }
    if (requirements.noAlpha && colorType === 6) {
      throw new Error(`${relPath}: has alpha channel (RGBA). iOS requires no transparency for app icon`);
    }

    return true;
  });
}

checkImage('Icon: icon.png (1024x1024, no alpha)', expo.icon || './assets/images/icon.png', {
  exactWidth: 1024, exactHeight: 1024, square: true, noAlpha: true,
});

if (expo.android?.adaptiveIcon?.foregroundImage) {
  checkImage('Icon: adaptive-icon.png (1024x1024)', expo.android.adaptiveIcon.foregroundImage, {
    minWidth: 1024, minHeight: 1024, square: true,
  });
}

const splashPlugin = (expo.plugins || []).find(p => Array.isArray(p) && p[0] === 'expo-splash-screen');
if (splashPlugin && splashPlugin[1]?.image) {
  checkImage('Splash: splash-icon.png (>=200px)', splashPlugin[1].image, {
    minWidth: 200, minHeight: 200,
  });
}

if (expo.web?.favicon) {
  checkImage('Web: favicon.png exists', expo.web.favicon, { minWidth: 16 });
}

// ─── 6. eas.json validation ───
check('eas.json exists', () => {
  const p = path.join(ROOT, 'eas.json');
  if (!fs.existsSync(p)) throw new Error('eas.json not found');
  const eas = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!eas.build) throw new Error('eas.json: build section missing');
  if (!eas.build.production) throw new Error('eas.json: production build profile missing');
  return true;
});

// ─── 7. Plugins validation ───
check('Plugins: expo-router present', () => {
  const plugins = (expo.plugins || []).map(p => Array.isArray(p) ? p[0] : p);
  if (!plugins.includes('expo-router')) throw new Error('expo-router plugin missing');
  return true;
});

check('Plugins: expo-secure-store present', () => {
  const plugins = (expo.plugins || []).map(p => Array.isArray(p) ? p[0] : p);
  if (!plugins.includes('expo-secure-store')) throw new Error('expo-secure-store plugin missing');
  return true;
});

// ─── 8. package.json checks ───
check('package.json: main is expo-router/entry', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  if (pkg.main !== 'expo-router/entry') {
    throw new Error(`package.json main should be "expo-router/entry" (found: ${pkg.main})`);
  }
  return true;
});

// ─── 9. TypeScript check ───
check('TypeScript: zero errors', () => {
  try {
    execSync('npx tsc --noEmit 2>&1', { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
    return true;
  } catch (e) {
    const output = e.stdout || e.stderr || '';
    const errorCount = (output.match(/error TS/g) || []).length;
    throw new Error(`${errorCount} TypeScript error(s) found. Run: npx tsc --noEmit`);
  }
});

// ─── 10. Native dependency warnings ───
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };

const nativeOnlyDeps = ['react-native-health', 'react-native-health-connect', 'react-native-shared-group-preferences'];
for (const dep of nativeOnlyDeps) {
  if (deps[dep]) {
    warn('Native dependency', `${dep} is native-only and may need extra config for EAS builds`);
  }
}

if (!deps['react-native-iap'] && !deps['expo-in-app-purchases']) {
  const subStore = path.join(ROOT, 'src/store/subscriptionStore.ts');
  if (fs.existsSync(subStore)) {
    const content = fs.readFileSync(subStore, 'utf8');
    if (content.includes("require('react-native-iap')")) {
      warn('Missing dependency', 'react-native-iap is used in subscriptionStore.ts but not in package.json (will fail on device)');
    }
  }
}

// ─── 11. .env check ───
check('Frontend .env: EXPO_PUBLIC_BACKEND_URL defined', () => {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) throw new Error('.env file not found');
  const content = fs.readFileSync(envPath, 'utf8');
  if (!content.includes('EXPO_PUBLIC_BACKEND_URL')) {
    throw new Error('EXPO_PUBLIC_BACKEND_URL not set in .env');
  }
  return true;
});

// ─── 12. iOS entitlements check ───
if (expo.ios?.entitlements) {
  check('iOS: HealthKit entitlement configured', () => {
    if (expo.ios.entitlements['com.apple.developer.healthkit'] && !expo.ios.infoPlist?.NSHealthShareUsageDescription) {
      throw new Error('HealthKit entitlement enabled but NSHealthShareUsageDescription missing in infoPlist');
    }
    return true;
  });

  check('iOS: App Groups configured for widgets', () => {
    const groups = expo.ios.entitlements['com.apple.security.application-groups'];
    if (groups && groups.length > 0) {
      passed.push('iOS: App Groups defined for widget communication');
    }
    return true;
  });
}

// ─── Print Report ───
console.log('\n' + '='.repeat(60));
console.log('  EAS BUILD CONFIGURATION VALIDATOR');
console.log('  PepTrack v' + (expo.version || '?'));
console.log('='.repeat(60));

console.log(`\n  PASSED (${passed.length})`);
passed.forEach(p => console.log(`    [OK]  ${p}`));

if (warnings.length > 0) {
  console.log(`\n  WARNINGS (${warnings.length})`);
  warnings.forEach(w => console.log(`    [!!]  ${w}`));
}

if (errors.length > 0) {
  console.log(`\n  ERRORS (${errors.length})`);
  errors.forEach(e => console.log(`    [XX]  ${e}`));
}

console.log('\n' + '-'.repeat(60));
if (errors.length === 0) {
  console.log('  RESULT: READY FOR EAS BUILD');
  console.log('  Run: eas build --platform ios --profile production');
} else {
  console.log(`  RESULT: ${errors.length} ISSUE(S) MUST BE FIXED`);
  process.exitCode = 1;
}
console.log('-'.repeat(60) + '\n');
