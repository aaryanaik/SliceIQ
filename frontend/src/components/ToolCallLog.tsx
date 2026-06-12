import { useState } from 'react';
import { ToolCallLog } from '../types';

interface ToolCallLogPanelProps {
  logs: ToolCallLog[];
}

const TOOL_ICONS: Record<string, string> = {
  get_order_by_id: '📦',
  get_orders_by_customer: '👤',
  update_order_status: '🔄',
  issue_refund: '💸',
  get_menu: '🍕',
  escalate_to_human: '🆘',
};

export default function ToolCallLogPanel({ logs }: ToolCallLogPanelProps) {
  const [open, setOpen] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  if (logs.length === 0) return null;

  return (
    <div className="mt-2 text-xs">
      {/* Toggle button */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-gray-400 hover:text-gray-600 transition-colors font-mono"
      >
        <span
          className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
        >
          ▶
        </span>
        <span>
          {logs.length} tool call{logs.length !== 1 ? 's' : ''}
        </span>
      </button>

      {/* Collapsible panel */}
      {open && (
        <div className="mt-2 space-y-1.5 border-l-2 border-gray-100 pl-3">
          {logs.map((log, i) => (
            <div key={i} className="bg-gray-50 rounded-lg overflow-hidden">
              {/* Tool call header */}
              <button
                onClick={() => setExpandedIndex(expandedIndex === i ? null : i)}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span>{TOOL_ICONS[log.toolName] ?? '🔧'}</span>
                  <span className="font-mono font-semibold text-gray-700">
                    {log.toolName}
                  </span>
                  {log.result.success ? (
                    <span className="text-green-600 text-[10px] font-semibold bg-green-50 px-1.5 py-0.5 rounded">
                      OK
                    </span>
                  ) : (
                    <span className="text-red-600 text-[10px] font-semibold bg-red-50 px-1.5 py-0.5 rounded">
                      ERR
                    </span>
                  )}
                </div>
                <span className="text-gray-400">{expandedIndex === i ? '−' : '+'}</span>
              </button>

              {/* Expanded detail */}
              {expandedIndex === i && (
                <div className="px-3 pb-3 space-y-2 border-t border-gray-100">
                  <div>
                    <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mt-2 mb-1">
                      Input
                    </p>
                    <pre className="bg-white rounded p-2 text-[10px] overflow-x-auto text-gray-700 border border-gray-200">
                      {JSON.stringify(log.input, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      Result
                    </p>
                    <pre
                      className={`rounded p-2 text-[10px] overflow-x-auto border ${
                        log.result.success
                          ? 'bg-white text-gray-700 border-gray-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {JSON.stringify(log.result, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
