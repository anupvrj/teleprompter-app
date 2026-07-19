const {
  withAndroidManifest,
  AndroidConfig,
} = require('expo/config-plugins');

const OVERLAY_PERMISSION = 'android.permission.SYSTEM_ALERT_WINDOW';
const FOREGROUND_SERVICE = 'android.permission.FOREGROUND_SERVICE';
const FOREGROUND_SPECIAL = 'android.permission.FOREGROUND_SERVICE_SPECIAL_USE';
const INTERNET = 'android.permission.INTERNET';

function addPermissions(androidManifest) {
  const manifest = androidManifest.manifest;
  if (!manifest['uses-permission']) {
    manifest['uses-permission'] = [];
  }

  const permissions = manifest['uses-permission'];
  const ensurePermission = (name) => {
    if (!permissions.some((item) => item.$?.['android:name'] === name)) {
      permissions.push({ $: { 'android:name': name } });
    }
  };

  ensurePermission(OVERLAY_PERMISSION);
  ensurePermission(FOREGROUND_SERVICE);
  ensurePermission(FOREGROUND_SPECIAL);
  ensurePermission(INTERNET);

  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest);
  if (!application.service) {
    application.service = [];
  }

  const serviceName = 'expo.modules.floatingprompter.FloatingPrompterService';
  const hasService = application.service.some(
    (item) => item.$?.['android:name'] === serviceName
  );

  if (!hasService) {
    application.service.push({
      $: {
        'android:name': serviceName,
        'android:exported': 'false',
        'android:foregroundServiceType': 'specialUse',
      },
      'property': [
        {
          $: {
            'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
            'android:value': 'teleprompter_overlay',
          },
        },
      ],
    });
  }

  return androidManifest;
}

module.exports = function withFloatingPrompter(config) {
  return withAndroidManifest(config, (config) => {
    config.modResults = addPermissions(config.modResults);
    return config;
  });
};
