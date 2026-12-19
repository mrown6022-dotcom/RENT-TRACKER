import * as webpush from 'web-push';
import { env } from '../config/env.js';

let isConfigured = false;

export function configureWebPush(): void {
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_EMAIL) {
    webpush.setVapidDetails(env.VAPID_EMAIL, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
    isConfigured = true;
    console.log('[push] Web Push configured');
  } else {
    console.log('[push] Web Push not configured - missing VAPID keys');
  }
}

export function isPushConfigured(): boolean {
  return isConfigured;
}

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export async function sendPushNotification(
  subscription: PushSubscription,
  payload: { title: string; body: string; icon?: string; data?: Record<string, unknown> },
): Promise<boolean> {
  if (!isConfigured) {
    console.warn('[push] Attempted to send notification but push is not configured');
    return false;
  }

  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
    return true;
  } catch (error: unknown) {
    const err = error as { statusCode?: number };
    if (err.statusCode === 410 || err.statusCode === 404) {
      console.log('[push] Subscription expired or invalid');
      return false;
    }
    console.error('[push] Failed to send notification:', error);
    return false;
  }
}

export async function sendPushToOwner(
  subscriptions: PushSubscription[],
  payload: { title: string; body: string; icon?: string; data?: Record<string, unknown> },
): Promise<number> {
  let successCount = 0;
  for (const sub of subscriptions) {
    const ok = await sendPushNotification(sub, payload);
    if (ok) successCount++;
  }
  return successCount;
}

export function getVapidPublicKey(): string {
  return env.VAPID_PUBLIC_KEY ?? '';
}