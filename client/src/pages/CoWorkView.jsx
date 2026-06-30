import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

const PROMPT = `Use the chronicle-tasks MCP tool to fetch my active tasks, then analyze them and give me a detailed prioritized plan of action. Include:
1. Suggested order to tackle them (with reasoning)
2. Time estimates for each task
3. Any dependencies or blockers between tasks
4. Quick wins I can accomplish first
5. Any recommendations or warnings about the workload`;

function ClaudeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18a8 8 0 110-16 8 8 0 010 16zm-1-11h2v6h-2zm0-4h2v2h-2z"/>
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
      <path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z"/>
      <path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z"/>
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
    </svg>
  );
}

export default function CoWorkView() {
  const [copied, setCopied] = useState(false);
  const [taskCount, setTaskCount] = useState(null);

  useEffect(() => {
    fetch('http://localhost:3001/api/tasks?status=active')
      .then(r => r.json())
      .then(data => setTaskCount(Array.isArray(data) ? data.length : 0))
      .catch(() => {});
  }, []);

  function copyPrompt() {
    navigator.clipboard.writeText(PROMPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="h-full flex flex-col p-6 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="font-display font-bold text-2xl text-ink mb-1">Co-Work with Claude</h1>
        <p className="text-sm text-ink-mid">
          Use Claude Desktop to analyze your tasks — no API key needed.
        </p>
      </div>

      {/* Steps */}
      <div className="flex flex-col gap-4 mb-8">
        {[
          {
            step: '1',
            title: 'Open Claude Desktop',
            desc: 'Launch the Claude Desktop app on your Mac.',
          },
          {
            step: '2',
            title: 'Restart if just configured',
            desc: 'The chronicle-tasks MCP server was just added to your Claude Desktop config. If this is your first time, quit and reopen Claude Desktop so it picks up the new server.',
          },
          {
            step: '3',
            title: 'Paste this prompt',
            desc: 'Copy the prompt below and send it to Claude. It will use the MCP tool to read your tasks directly.',
          },
        ].map(({ step, title, desc }) => (
          <div key={step} className="flex gap-4 items-start">
            <div className="w-7 h-7 rounded-full bg-accent/20 text-accent font-display font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
              {step}
            </div>
            <div>
              <p className="text-sm font-semibold text-ink">{title}</p>
              <p className="text-xs text-ink-mid mt-0.5 leading-relaxed">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Prompt box */}
      <div className="bg-surface border border-rim rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-rim">
          <span className="text-xs text-ink-dim font-mono">Prompt for Claude</span>
          {taskCount !== null && (
            <span className="text-xs text-ink-dim">{taskCount} active task{taskCount !== 1 ? 's' : ''}</span>
          )}
        </div>
        <div className="p-4">
          <p className="text-sm text-ink-mid leading-relaxed whitespace-pre-wrap font-mono text-xs">{PROMPT}</p>
        </div>
        <div className="px-4 pb-4">
          <motion.button
            onClick={copyPrompt}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-void font-display font-semibold text-sm hover:bg-accent/90 transition-all duration-150"
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            {copied ? 'Copied!' : 'Copy Prompt'}
          </motion.button>
        </div>
      </div>

      {/* Footer note */}
      <p className="mt-4 text-xs text-ink-dim text-center">
        Claude Desktop reads your tasks live via the <code className="text-accent">chronicle-tasks</code> MCP server.
      </p>
    </div>
  );
}
