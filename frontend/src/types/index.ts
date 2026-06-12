export interface Customer {
  id: string;
  email: string;
  name: string;
}

export interface AuthState {
  token: string;
  customer: Customer;
}

export interface ToolCallLog {
  toolName: string;
  input: Record<string, unknown>;
  result: {
    success: boolean;
    data?: unknown;
    error?: string;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCallLogs?: ToolCallLog[];
  timestamp: Date;
  isError?: boolean;
}

export interface ApiError {
  error: string;
  code: string;
  message: string;
}

export interface Toast {
  id: string;
  message: string;
  type: 'error' | 'success' | 'info';
}
