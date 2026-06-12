import { useState, useRef, useEffect, useCallback } from 'react';
import { Customer, ChatMessage, ToolCallLog, Toast } from '../types';
import { sendChatMessage } from '../api/client';
import MessageBubble from './MessageBubble';
import TypingIndicator from './TypingIndicator';
import ToastContainer from './Toast';

interface ChatProps {
  customer: Customer;
  onLogout: () => void;
}

let messageIdCounter = 0;
function nextId() {
  return `msg-${++messageIdCounter}`;
}

export default function Chat({ customer, onLogout }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: nextId(),
      role: 'assistant',
      content: `Hi ${customer.name}! 👋 I'm SliceIQ, your pizza support assistant. How can I help you today?\n\nYou can ask me about your orders, request a refund, check the menu, or anything else pizza-related!`,
      timestamp: new Date(),
    },
  ]);

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  // Accumulate tool call logs for the current in-flight message
  const pendingToolLogs = useRef<ToolCallLog[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  function addToast(message: string, type: Toast['type'] = 'error') {
    const id = `toast-${Date.now()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }

  function removeToast(id: string) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isTyping) return;

    setInput('');
    pendingToolLogs.current = [];

    // Append user message
    const userMsg: ChatMessage = {
      id: nextId(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    try {
      await sendChatMessage(text, conversationId, {
        onToolCall: (log) => {
          pendingToolLogs.current.push(log);
        },
        onMessage: (content, toolCallLogs, newConversationId) => {
          const allLogs = [...pendingToolLogs.current, ...toolCallLogs];
          // Deduplicate by toolName+JSON of input
          const seen = new Set<string>();
          const deduped = allLogs.filter((l) => {
            const key = l.toolName + JSON.stringify(l.input);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

          const agentMsg: ChatMessage = {
            id: nextId(),
            role: 'assistant',
            content,
            toolCallLogs: deduped,
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, agentMsg]);
          if (newConversationId) setConversationId(newConversationId);
          pendingToolLogs.current = [];
        },
        onError: (message) => {
          addToast(message, 'error');
          const errMsg: ChatMessage = {
            id: nextId(),
            role: 'assistant',
            content: 'Sorry, I ran into an issue. Please try again.',
            isError: true,
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, errMsg]);
        },
        onDone: () => {
          setIsTyping(false);
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Connection error';
      addToast(msg, 'error');
      setIsTyping(false);
    }
  }, [input, isTyping, conversationId]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  // Auto-resize textarea
  function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  }

  const quickReplies = [
    'Where is my order?',
    "What's on the menu?",
    'I want a refund',
    'I got the wrong pizza',
  ];

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-brand-500 flex items-center justify-center text-xl">
            🍕
          </div>
          <div>
            <h1 className="font-bold text-gray-900 text-sm">SliceIQ Support</h1>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-gray-500">Online</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500 hidden sm:block">
            {customer.name} · {customer.email}
          </span>
          <button
            onClick={onLogout}
            className="text-xs text-gray-500 hover:text-gray-700 border border-gray-200 rounded-lg px-3 py-1.5 transition-colors"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} customerName={customer.name} />
        ))}
        {isTyping && <TypingIndicator />}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick replies (shown only when no conversation yet) */}
      {messages.length === 1 && !isTyping && (
        <div className="px-4 pb-2 flex flex-wrap gap-2">
          {quickReplies.map((reply) => (
            <button
              key={reply}
              onClick={() => {
                setInput(reply);
                inputRef.current?.focus();
              }}
              className="text-xs border border-brand-300 text-brand-600 rounded-full px-3 py-1.5 hover:bg-brand-50 transition-colors"
            >
              {reply}
            </button>
          ))}
        </div>
      )}

      {/* Input area */}
      <div className="bg-white border-t border-gray-200 px-4 py-3">
        <div className="flex items-end gap-3 bg-gray-50 rounded-2xl border border-gray-200 px-4 py-3">
          <textarea
            ref={inputRef}
            value={input}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={isTyping}
            placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
            rows={1}
            className="flex-1 bg-transparent text-sm text-gray-800 placeholder-gray-400 resize-none focus:outline-none disabled:opacity-50"
            style={{ maxHeight: '120px' }}
          />
          <button
            onClick={() => void sendMessage()}
            disabled={!input.trim() || isTyping}
            className="w-9 h-9 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:bg-gray-200 flex items-center justify-center transition-colors flex-shrink-0"
          >
            <svg
              className="w-4 h-4 text-white disabled:text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
              />
            </svg>
          </button>
        </div>
        <p className="text-[10px] text-gray-400 text-center mt-2">
          SliceIQ may make mistakes. Verify important details.
        </p>
      </div>

      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
