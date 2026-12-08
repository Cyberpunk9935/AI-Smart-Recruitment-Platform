'use client';

import React, { useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { Bell, Send } from 'lucide-react';

export default function CandidateMessagesPage() {
  const [messages, setMessages] = useState([
    { sender: 'David Miller (Acme Corp)', text: 'Hi Sarah, loved your technical assessment submission. Are you available for a follow-up call tomorrow?', time: '2:30 PM', incoming: true },
  ]);
  const [input, setInput] = useState('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setMessages([...messages, { sender: 'You', text: input, time: 'Just now', incoming: false }]);
    setInput('');
  };

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-950/40 via-slate-900/65 to-indigo-950/40 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Communications
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">Recruiter Messages</h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Secure messaging channel with hiring managers and recruiters.</p>
            </div>
          </div>

          <div className="glass-panel rounded-2xl border border-[var(--border-subtle)] flex flex-col h-[500px]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-xs font-semibold text-blue-300">
                DM
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">David Miller • Acme Corp</p>
                <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Online
                </p>
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs">
              {messages.map((msg, i) => (
                <div key={i} className={`flex flex-col ${msg.incoming ? 'items-start' : 'items-end'}`}>
                  <div className={`p-3.5 rounded-2xl max-w-md ${msg.incoming ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]' : 'bg-blue-600 text-white'}`}>
                    <p className={`font-semibold text-[10px] mb-1 ${msg.incoming ? 'text-[var(--text-secondary)]' : 'text-blue-100'}`}>{msg.sender}</p>
                    <p>{msg.text}</p>
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] mt-1">{msg.time}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleSend} className="p-4 border-t border-[var(--border-subtle)] flex gap-3">
              <input
                type="text"
                placeholder="Type your message..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-2 transition-all"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
