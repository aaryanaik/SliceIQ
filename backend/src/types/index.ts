import { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  customerId?: string;
  customerEmail?: string;
}

export interface ApiError {
  error: string;
  code: string;
  message: string;
}

export interface ToolResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  toolCallLogs?: ToolCallLog[];
  timestamp: string;
}

export interface ToolCallLog {
  toolName: string;
  input: Record<string, unknown>;
  result: ToolResult;
}
