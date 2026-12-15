// Third-party code, bundled into vendor/deps.js with `npm run vendor`.
// Shipped inside the app instead of loaded from a CDN, so it works offline
// and the iOS app never downloads code at runtime.
export { createClient } from '@supabase/supabase-js';
export { Capacitor } from '@capacitor/core';
export { LocalNotifications } from '@capacitor/local-notifications';
export { PushNotifications } from '@capacitor/push-notifications';
