const { withEntitlementsPlist } = require("expo/config-plugins");

// SDK 58 auto-applies the installed Apple auth plugin, even in offline builds.
module.exports = config => withEntitlementsPlist(config, mod => {
  delete mod.modResults["com.apple.developer.applesignin"];
  delete mod.modResults["com.apple.developer.associated-domains"];
  return mod;
});
