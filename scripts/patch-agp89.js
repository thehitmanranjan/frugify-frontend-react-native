/**
 * AGP 8.9 / Gradle 8.11 compatibility patches for RN 0.73 + Expo SDK 50.
 *
 * Play requires targetSdk 36, which requires AGP >= 8.9.1 and Gradle >= 8.11.1.
 * Those versions removed/changed a few Gradle and AGP APIs that this older
 * dependency set still uses. This script re-applies the minimal fixes after
 * every `npm install` (wired through the "postinstall" script).
 *
 * It is idempotent: already-patched files are left untouched.
 */

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

function patch(relPath, edits) {
  const file = path.join(root, relPath);
  if (!fs.existsSync(file)) {
    console.warn(`[patch-agp89] skip (missing): ${relPath}`);
    return;
  }

  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  for (const { search, replace } of edits) {
    if (!content.includes(search)) continue;
    content = content.split(search).join(replace);
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(file, content);
    console.log(`[patch-agp89] patched: ${relPath}`);
  }
}

// 1) RN's Gradle plugin is built from source. Its build script uses
//    org.gradle.configurationcache.extensions.serviceOf (removed in Gradle 8.11)
//    and compiles with allWarningsAsErrors, which new Gradle deprecations break.
patch('node_modules/@react-native/gradle-plugin/build.gradle.kts', [
  {
    search: 'import org.gradle.api.internal.classpath.ModuleRegistry\n',
    replace: '',
  },
  {
    search: 'import org.gradle.configurationcache.extensions.serviceOf\n',
    replace: '',
  },
  {
    search: `  testRuntimeOnly(
      files(
          serviceOf<ModuleRegistry>()
              .getModule("gradle-tooling-api-builders")
              .classpath
              .asFiles
              .first()))
`,
    replace: '',
  },
  {
    search: 'allWarningsAsErrors = true',
    replace: 'allWarningsAsErrors = false',
  },
]);

// 2) AGP 8.9 no longer creates package*Assets tasks for library modules.
//    Depend on the asset merge tasks instead so dev-menu assets are copied.
patch('node_modules/expo-dev-menu/android/build.gradle', [
  {
    search: `project.afterEvaluate {
  packageDebugAssets.dependsOn copyAssets
  packageReleaseWithDevMenuAssets.dependsOn copyAssets
}`,
    replace: `project.afterEvaluate {
  // AGP 8.9+ no longer creates package*Assets tasks for library modules.
  // Wire the asset copy into the merge tasks instead.
  tasks.matching { it.name == 'mergeDebugAssets' || it.name == 'mergeReleaseWithDevMenuAssets' }.configureEach {
    dependsOn copyAssets
  }
}`,
  },
]);

// 3) Expo's publishing helper reads components.release, which AGP 8.9 may not
//    register. Publishing is only used for mavenLocal releases, so skip it when
//    the component is unavailable.
patch('node_modules/expo-modules-core/android/ExpoModulesCorePlugin.gradle', [
  {
    search: `  afterEvaluate {
    publishing {
      publications {
        release(MavenPublication) {
          from components.release
        }
      }
      repositories {
        maven {
          url = mavenLocal().url
        }
      }
    }
  }

  android {
    publishing {
      singleVariant("release") {
        withSourcesJar()
      }
    }
  }
}`,
    replace: `  android {
    publishing {
      singleVariant("release") {
        withSourcesJar()
      }
    }
  }

  afterEvaluate {
    // AGP 8.9 may not register the release software component. Publishing is
    // only needed for mavenLocal releases, so skip it when unavailable.
    def releaseComponent = components.findByName("release")
    if (releaseComponent != null) {
      publishing {
        publications {
          release(MavenPublication) {
            from releaseComponent
          }
        }
        repositories {
          maven {
            url = mavenLocal().url
          }
        }
      }
    }
  }
}`,
  },
]);
