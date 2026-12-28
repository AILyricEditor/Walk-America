const { withAndroidManifest } = require('@expo/config-plugins');

const READ_STEPS_PERMISSION = 'android.permission.health.READ_STEPS';
const READ_HEALTH_DATA_HISTORY_PERMISSION = 'android.permission.health.READ_HEALTH_DATA_HISTORY';
const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';
const SHOW_PERMISSIONS_RATIONALE = 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';
const VIEW_PERMISSION_USAGE = 'android.intent.action.VIEW_PERMISSION_USAGE';
const HEALTH_PERMISSIONS_CATEGORY = 'android.intent.category.HEALTH_PERMISSIONS';
const START_VIEW_PERMISSION_USAGE = 'android.permission.START_VIEW_PERMISSION_USAGE';
const PERMISSION_USAGE_ALIAS = 'expo.modules.healthconnect.ViewPermissionUsageActivity';

function asArray(value) {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function addUsesPermission(manifest, permission) {
  const permissions = asArray(manifest['uses-permission']);
  if (!permissions.some((item) => item.$?.['android:name'] === permission)) {
    permissions.push({ $: { 'android:name': permission } });
  }
  manifest['uses-permission'] = permissions;
}

function addPackageQuery(manifest, packageName) {
  const queries = asArray(manifest.queries);
  const query = queries[0] ?? {};
  const packages = asArray(query.package);

  if (!packages.some((item) => item.$?.['android:name'] === packageName)) {
    packages.push({ $: { 'android:name': packageName } });
  }

  query.package = packages;
  manifest.queries = [query, ...queries.slice(1)];
}

function addIntentFilter(activity, actionName, categoryName) {
  const filters = asArray(activity['intent-filter']);
  const exists = filters.some((filter) =>
    asArray(filter.action).some((action) => action.$?.['android:name'] === actionName),
  );

  if (!exists) {
    const filter = {
      action: [{ $: { 'android:name': actionName } }],
    };
    if (categoryName) {
      filter.category = [{ $: { 'android:name': categoryName } }];
    }
    filters.push(filter);
  }

  activity['intent-filter'] = filters;
}

function addPermissionUsageAlias(application, targetActivity) {
  const aliases = asArray(application['activity-alias']);

  if (aliases.some((alias) => alias.$?.['android:name'] === PERMISSION_USAGE_ALIAS)) {
    application['activity-alias'] = aliases;
    return;
  }

  aliases.push({
    $: {
      'android:name': PERMISSION_USAGE_ALIAS,
      'android:exported': 'true',
      'android:targetActivity': targetActivity,
      'android:permission': START_VIEW_PERMISSION_USAGE,
    },
    'intent-filter': [
      {
        action: [{ $: { 'android:name': VIEW_PERMISSION_USAGE } }],
        category: [{ $: { 'android:name': HEALTH_PERMISSIONS_CATEGORY } }],
      },
    ],
  });

  application['activity-alias'] = aliases;
}

module.exports = function withHealthConnect(config) {
  return withAndroidManifest(config, (config) => {
    const { manifest } = config.modResults;
    const application = asArray(manifest.application)[0] ?? {};
    const activities = asArray(application.activity);
    const mainActivity =
      activities.find((activity) => activity.$?.['android:name'] === '.MainActivity') ?? null;

    addUsesPermission(manifest, READ_STEPS_PERMISSION);
    addUsesPermission(manifest, READ_HEALTH_DATA_HISTORY_PERMISSION);
    addPackageQuery(manifest, HEALTH_CONNECT_PACKAGE);

    if (mainActivity) {
      addIntentFilter(mainActivity, SHOW_PERMISSIONS_RATIONALE);
    }

    addPermissionUsageAlias(application, mainActivity?.$?.['android:name'] ?? '.MainActivity');

    return config;
  });
};
