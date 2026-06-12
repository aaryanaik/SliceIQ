/**
 * routes/chat.ts — POST /api/chat
 *
 * Streams the agent response via Server-Sent Events (SSE).
 *
 * SSE event types emitted:
 *   tool_call   — { toolName, input, result }  (one per tool invocation)
 *   message     — { content }                  (final agent text)
 *   error       — { message }                  (on failure)
 *   done        — {}                            (signals end of stream)
 *
 * Conversation history is persisted in the Conversation table so the
 * agent maintains memory across browser refreshes.
 */

import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest, ApiError, ToolCallLog } from '../types';
import { requireAuth } from '../middleware/auth';
import { runAgentLoop, deserializeHistory, ConversationMessage } from '../agent/react-loop';

const router = Router();
const prisma = new PrismaClient();

router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { message, conversationId } = req.body as {
    message?: string;
    conversationId?: string;
  };

  if (!message || typeof message !== 'string' || message.trim() === '') {
    const err: ApiError = {
      error: 'VALIDATION_ERROR',
      code: '400',
      message: 'message is required.',
    };
    return res.status(400).json(err);
  }

  // ── Set up SSE ─────────────────────────────────────────────────────────────
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const emit = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    // ── Load or create conversation ──────────────────────────────────────────
    let conversation = conversationId
      ? await prisma.conversation.findFirst({
          where: { id: conversationId, customerId: req.customerId! },
        })
      : null;

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: { customerId: req.customerId!, messages: [] },
      });
    }

    const history: ConversationMessage[] = deserializeHistory(
      conversation.messages as unknown[],
    );

    // ── Run the ReAct loop, streaming tool calls as they happen ──────────────
    const result = await runAgentLoop(
      history,
      message.trim(),
      (log: ToolCallLog) => {
        emit('tool_call', log);
      },
    );

    // ── Persist updated conversation history ─────────────────────────────────
    // Serialize to simple {role, content: string} pairs for DB storage
    const updatedHistory = [
      ...history.map((m) => ({
        role: m.role,
        content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      })),
      { role: 'user' as const, content: message.trim() },
      { role: 'assistant' as const, content: result.message },
    ];

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { messages: updatedHistory },
    });

    // ── Emit final message and close stream ──────────────────────────────────
    emit('message', {
      content: result.message,
      conversationId: conversation.id,
      toolCallLogs: result.toolCallLogs,
    });
    emit('done', {});
    res.end();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    emit('error', { message: `Agent error: ${msg}` });
    emit('done', {});
    res.end();
  }
});

// GET /api/chat/history — load conversation history for a session
router.get('/history', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { conversationId } = req.query as { conversationId?: string };

  if (!conversationId) {
    return res.json({ messages: [], conversationId: null });
  }

  try {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, customerId: req.customerId! },
    });

    if (!conversation) {
      return res.json({ messages: [], conversationId: null });
    }

    return res.json({
      messages: conversation.messages,
      conversationId: conversation.id,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: 'SERVER_ERROR', code: '500', message: msg });
  }
});

export default router;
