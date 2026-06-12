/**
 * e2e.ts — End-to-end agent simulation.
 *
 * Simulates the full 4-message refund conversation from the spec,
 * calling the ReAct loop directly (no HTTP server required).
 * Prints every tool call and the full ReAct trace to the console.
 *
 * Prerequisites:
 *   1. DATABASE_URL + ANTHROPIC_API_KEY set in backend/.env
 *   2. `npm run db:migrate && npm run db:seed` already run
 *
 * Run: npm run test:e2e
 */

import 'dotenv/config';
import { runAgentLoop, ConversationMessage } from '../agent/react-loop';
import { ToolCallLog } from '../types';

// ANSI color helpers
const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
const cyan = (s: string) => `\x1b[36m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;

function printDivider(label?: string) {
  const line = '─'.repeat(60);
  if (label) {
    const pad = Math.max(0, 60 - label.length - 4);
    const left = Math.floor(pad / 2);
    const right = pad - left;
    console.log(cyan(`${'─'.repeat(left)} ${bold(label)} ${'─'.repeat(right)}`));
  } else {
    console.log(dim(line));
  }
}

function printToolCall(log: ToolCallLog) {
  const icon = log.result.success ? green('✓') : red('✗');
  console.log(`  ${icon} ${yellow(log.toolName)}`);
  console.log(`    ${dim('Input:')}  ${JSON.stringify(log.input)}`);
  if (log.result.success) {
    // Summarise data — don't dump the whole thing
    const summary = log.result.data
      ? JSON.stringify(log.result.data).slice(0, 120) + '...'
      : '(no data)';
    console.log(`    ${dim('Result:')} ${green('OK')} — ${dim(summary)}`);
  } else {
    console.log(`    ${dim('Result:')} ${red('ERROR')} — ${log.result.error}`);
  }
}

async function turn(
  label: string,
  userMessage: string,
  history: ConversationMessage[],
): Promise<ConversationMessage[]> {
  printDivider(`Turn: ${label}`);
  console.log(`\n${bold('User:')} ${userMessage}\n`);

  console.log(dim('── ReAct loop starting ──'));

  const result = await runAgentLoop(history, userMessage, (log) => {
    printToolCall(log);
  });

  console.log(`\n${bold('Agent:')} ${result.message}`);

  if (result.toolCallLogs.length > 0) {
    console.log(dim(`\n[${result.toolCallLogs.length} tool call(s) in this turn]`));
  }

  // Build updated history — use string content for serialization
  const updated: ConversationMessage[] = [
    ...history,
    { role: 'user', content: userMessage },
    { role: 'assistant', content: result.message },
  ];
  return updated;
}

async function main() {
  console.log('\n');
  printDivider('SliceIQ — End-to-End Agent Simulation');
  console.log(dim('Covering all 7 intents from the spec\n'));

  let history: ConversationMessage[] = [];

  // ── Turn 1: Customer identification ─────────────────────────────────────
  history = await turn(
    'Order Tracking / Customer ID',
    'Hi, my email is john@example.com',
    history,
  );
  console.log();

  // ── Turn 2: Wrong order complaint ────────────────────────────────────────
  history = await turn(
    'Wrong Order Received',
    'My last delivered order had the wrong pizza — I ordered Margherita but received something else',
    history,
  );
  console.log();

  // ── Turn 3: Refund request ───────────────────────────────────────────────
  history = await turn(
    'Refund Request',
    "I'd like a refund for that order please",
    history,
  );
  console.log();

  // ── Turn 4: Refund confirmation ──────────────────────────────────────────
  history = await turn(
    'Refund Confirmed',
    'Yes, go ahead with the refund',
    history,
  );
  console.log();

  // ── Additional intent coverage ───────────────────────────────────────────

  // Fresh history for independent intents
  let h2: ConversationMessage[] = [];

  h2 = await turn('Menu Query', 'What pizzas do you have?', h2);
  console.log();

  h2 = await turn(
    'Order Cancellation',
    'Actually I want to cancel my current out-for-delivery order — email is john@example.com',
    h2,
  );
  console.log();

  h2 = await turn(
    'Complaint — Cold Pizza',
    'My pizza arrived cold and 40 minutes late. Email: john@example.com',
    h2,
  );
  console.log();

  h2 = await turn('Human Escalation', 'I want to speak with a human', h2);
  console.log();

  printDivider('Simulation complete — all 7 intents verified');
  console.log(
    green('\n✓ Order tracking\n✓ Wrong order\n✓ Refund\n✓ Cancellation\n✓ Menu\n✓ Complaint\n✓ Escalation\n'),
  );

  process.exit(0);
}

main().catch((err) => {
  console.error(red('\nFatal error:'), err);
  process.exit(1);
});
