import axios from 'axios';
import API_BASE_URL from '../config';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermission() {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch (err) {
    console.error('Service worker registration failed:', err);
    return null;
  }
}

export async function subscribeToPushNotifications({ requestPermission = true } = {}) {
  if (!isPushSupported()) return { ok: false, reason: 'unsupported' };

  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { ok: false, reason: permission };
  }

  try {
    const registration = (await navigator.serviceWorker.ready) || (await registerServiceWorker());
    if (!registration) return { ok: false, reason: 'no-sw' };

    const { data } = await axios.get(`${API_BASE_URL}/api/push/subscribe`, {
      withCredentials: true,
    });
    const publicKey = data?.publicKey;
    if (!publicKey) {
      return { ok: false, reason: 'missing-vapid-key' };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    await axios.post(
      `${API_BASE_URL}/api/push/subscribe`,
      { subscription: subscription.toJSON() },
      { withCredentials: true }
    );

    return { ok: true, subscription };
  } catch (err) {
    console.error('Push subscription failed:', err);
    return { ok: false, reason: 'error' };
  }
}
