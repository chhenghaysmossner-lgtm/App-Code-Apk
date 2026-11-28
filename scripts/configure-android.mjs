import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const appResDir = path.join(androidDir, 'app', 'src', 'main', 'res');
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
const stringsPath = path.join(appResDir, 'values', 'strings.xml');
const logoPath = path.join(rootDir, 'assets', 'logo.png');

if (!fs.existsSync(androidDir)) {
  console.error('Android project folder not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Ensure strings.xml preserves UTF-8 Japanese app name: Yosuke 陽介
const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Yosuke 陽介</string>
    <string name="title_activity_main">Yosuke 陽介</string>
    <string name="package_name">com.yosuke.editor</string>
    <string name="custom_url_scheme">com.yosuke.editor</string>
</resources>
`;
fs.mkdirSync(path.dirname(stringsPath), { recursive: true });
fs.writeFileSync(stringsPath, stringsXml, 'utf8');
console.log('Updated strings.xml with app_name: Yosuke 陽介');

// 2. Patch AndroidManifest.xml with Android 10-14 storage permissions & FileProvider
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  const permissionsBlock = `
    <uses-permission android:name="android.permission.INTERNET" />
    <!-- Android 10 - 12 (API 29 - 32) Legacy Storage -->
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <!-- Android 13 - 14 (API 33 - 34) Granular Media -->
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
    <!-- Android 11 - 14 Full Workspace Storage Access -->
    <uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" />
`;

  // Remove duplicate permission lines before inserting clean block
  manifest = manifest
    .replace(/<uses-permission[^>]*READ_EXTERNAL_STORAGE[^>]*\/>\s*/g, '')
    .replace(/<uses-permission[^>]*WRITE_EXTERNAL_STORAGE[^>]*\/>\s*/g, '')
    .replace(/<uses-permission[^>]*READ_MEDIA_IMAGES[^>]*\/>\s*/g, '')
    .replace(/<uses-permission[^>]*READ_MEDIA_VIDEO[^>]*\/>\s*/g, '')
    .replace(/<uses-permission[^>]*READ_MEDIA_AUDIO[^>]*\/>\s*/g, '')
    .replace(/<uses-permission[^>]*MANAGE_EXTERNAL_STORAGE[^>]*\/>\s*/g, '')
    .replace(/<uses-permission[^>]*INTERNET[^>]*\/>\s*/g, '');

  manifest = manifest.replace('</manifest>', `${permissionsBlock}\n</manifest>`);

  // Ensure requestLegacyExternalStorage="true" for Android 10
  if (!manifest.includes('android:requestLegacyExternalStorage')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:requestLegacyExternalStorage="true"'
    );
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml with Android 10-14 storage permissions');
}

// 3. Fallback launcher icon generation if ImageMagick convert is available and any mipmap is missing
if (fs.existsSync(logoPath)) {
  const iconSizes = [
    { folder: 'mipmap-mdpi', size: 48 },
    { folder: 'mipmap-hdpi', size: 72 },
    { folder: 'mipmap-xhdpi', size: 96 },
    { folder: 'mipmap-xxhdpi', size: 144 },
    { folder: 'mipmap-xxxhdpi', size: 192 },
  ];

  let hasConvert = false;
  try {
    execSync('which convert', { stdio: 'ignore' });
    hasConvert = true;
  } catch {
    hasConvert = false;
  }

  if (hasConvert) {
    for (const { folder, size } of iconSizes) {
      const outDir = path.join(appResDir, folder);
      fs.mkdirSync(outDir, { recursive: true });
      const launcher = path.join(outDir, 'ic_launcher.png');
      const launcherRound = path.join(outDir, 'ic_launcher_round.png');
      const launcherFg = path.join(outDir, 'ic_launcher_foreground.png');

      if (!fs.existsSync(launcher)) {
        execSync(`convert "${logoPath}" -resize ${size}x${size} "${launcher}"`);
      }
      if (!fs.existsSync(launcherRound)) {
        execSync(`convert "${logoPath}" -resize ${size}x${size} "${launcherRound}"`);
      }
      if (!fs.existsSync(launcherFg)) {
        const fgSize = Math.round(size * 1.5);
        execSync(
          `convert "${logoPath}" -resize ${size}x${size} -gravity center -background none -extent ${fgSize}x${fgSize} "${launcherFg}"`
        );
      }
    }
    console.log('Verified Android mipmap launcher icons from assets/logo.png');
  }
}

// 4. Apply app version (from package.json) to the Android build
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const [maj = 1, min = 0, patch = 0] = String(pkg.version || '1.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  const versionCode = maj * 10000 + min * 100 + patch;
  const gradlePath = path.join(androidDir, 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    let gradle = fs.readFileSync(gradlePath, 'utf8');
    gradle = gradle
      .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
      .replace(/versionName\s+"[^"]*"/, `versionName "${pkg.version}"`);
    fs.writeFileSync(gradlePath, gradle, 'utf8');
    console.log(`Set Android versionName ${pkg.version} (versionCode ${versionCode})`);
  }
} catch (err) {
  console.warn('Could not set Android version:', err);
}
