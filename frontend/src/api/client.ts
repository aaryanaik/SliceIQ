/**
 * client.ts — Typed API wrappers for the SliceIQ backend.
 *
 * The chat function uses the Fetch EventSource pattern to consume SSE
 * streams. All other calls use plain fetch with JSON.
 */

import { AuthState, ToolCallLog } from '../types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

// ── Auth helpers ─────────────────────────────────────────────────────────────

function getToken(): string | null {
  return localStorage.getItem('sliceiq_token');
}

function authHeaders(): HeadersInit {
  const token = getToken();
  return token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(body.message ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ── Auth API ──────────────────────────────────────────────────────────────────

export async function login(email: string, password: string): Promise<AuthState> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handleResponse<AuthState>(res);
}

export async function register(
  email: string,
  name: string,
  password: string,
): Promise<AuthState> {
  const res = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name, password }),
  });
  return handleResponse<AuthState>(res);
}

// ── Menu API ──────────────────────────────────────────────────────────────────

export async function getMenu() {
  const res = await fetch(`${BASE_URL}/api/menu`);
  return handleResponse<{ items: unknown[]; grouped: Record<string, unknown[]>; count: number }>(res);
}

// ── Chat SSE ──────────────────────────────────────────────────────────────────

export interface ChatStreamCallbacks {
  onToolCall: (log: ToolCallLog) => void;
  onMessage: (content: string, toolCallLogs: ToolCallLog[], conversationId: string) => void;
  onError: (message: string) => void;
  onDone: () => void;
}

export async function sendChatMessage(
  message: string,
  conversationId: string | null,
  callbacks: ChatStreamCallbacks,
): Promise<void> {
  const token = getToken();
  if (!token) {
    callbacks.onError('Not authenticated. Please log in again.');
    callbacks.onDone();
    return;
  }

  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ message, conversationId }),
  });

  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    callbacks.onError(body.message ?? `HTTP ${res.status}`);
    callbacks.onDone();
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // Parse complete SSE events from buffer
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? ''; // keep incomplete last chunk

    for (const eventBlock of events) {
      const lines = eventBlock.trim().split('\n');
      let eventType = 'message';
      let dataLine = '';

      for (const line of lines) {
        if (line.startsWith('event: ')) eventType = line.slice(7).trim();
        if (line.startsWith('data: ')) dataLine = line.slice(6).trim();
      }

      if (!dataLine) continue;

      try {
        const payload = JSON.parse(dataLine);
        if (eventType === 'tool_call') {
          callbacks.onToolCall(payload as ToolCallLog);
        } else if (eventType === 'message') {
          callbacks.onMessage(
            payload.content as string,
            (payload.toolCallLogs ?? []) as ToolCallLog[],
            payload.conversationId as string,
          );
        } else if (eventType === 'error') {
          callbacks.onError((payload as { message: string }).message);
        } else if (eventType === 'done') {
          callbacks.onDone();
        }
      } catch {
        // Ignore parse errors for malformed SSE lines
      }
    }
  }
}

// ── Chat history ──────────────────────────────────────────────────────────────

export async function getChatHistory(conversationId: string) {
  const res = await fetch(
    `${BASE_URL}/api/chat/history?conversationId=${conversationId}`,
    { headers: authHeaders() },
  );
  return handleResponse<{ messages: unknown[]; conversationId: string | null }>(res);
}
