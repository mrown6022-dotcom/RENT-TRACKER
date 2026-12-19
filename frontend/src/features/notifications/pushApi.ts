import { client } from '../../lib/api/client';
import type { ApiSuccess } from '../../types/api';

export async function getVapidKey(): Promise<{ publicKey: string }> {
  const res = await client.get<ApiSuccess<{ publicKey: string }>>('/push/key');
  return res.data.data;
}

export async function subscribe(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}): Promise<{ subscribed: boolean; updated: boolean }> {
  const res = await client.post<ApiSuccess<{ subscribed: boolean; updated: boolean }>>('/push/subscribe', input);
  return res.data.data;
}

export async function unsubscribe(): Promise<{ unsubscribed: boolean }> {
  await client.delete('/push/unsubscribe');
  return { unsubscribed: true };
}