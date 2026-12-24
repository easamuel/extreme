import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquare, Send, UserCheck, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface ChatMessageItem {
  id: string;
  senderType: 'USER' | 'AI' | 'ADMIN' | 'SYSTEM';
  senderName: string;
  body: string;
  createdAt: string;
}

interface ChatSessionData {
  id: string;
  visitorToken: string;
  status: 'AI_ACTIVE' | 'ADMIN_REQUESTED' | 'ADMIN_JOINED' | 'CLOSED';
  messages: ChatMessageItem[];
}

const STORAGE_KEY = 'es_academy_chat_token';

export const SupportChatWidget: React.FC = () => {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<ChatSessionData | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [requestingAdmin, setRequestingAdmin] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Never show chat widget inside proctored exam room or restricted admin pages
  const isHiddenRoute =
    pathname.startsWith('/quiz/') ||
    pathname.startsWith('/test/') ||
    pathname.startsWith('/exams/') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/jj/');

  // Inside Student/Tutor Dashboard, chat opens from the top header / sidebar button so nothing covers bottom action bars
  const isDockedRoute = pathname.startsWith('/dashboard') || pathname.startsWith('/tutor');

  useEffect(() => {
    const onOpenChat = () => setOpen(true);
    window.addEventListener('es:open-support-chat', onOpenChat);
    return () => window.removeEventListener('es:open-support-chat', onOpenChat);
  }, []);

  const initOrResumeSession = useCallback(async () => {
    try {
      const savedToken = localStorage.getItem(STORAGE_KEY) || undefined;
      const res = await apiRequest<{ session: ChatSessionData }>('/chat/session', {
        method: 'POST',
        body: JSON.stringify({
          ...(savedToken ? { visitorToken: savedToken } : {}),
          ...(user ? { visitorName: user.fullName, visitorEmail: user.email } : {}),
        }),
      });
      localStorage.setItem(STORAGE_KEY, res.session.visitorToken);
      setSession(res.session);
    } catch {
      // silent retry on next open
    }
  }, [user]);

  useEffect(() => {
    if (open && !session && !isHiddenRoute) {
      void initOrResumeSession();
    }
  }, [open, session, isHiddenRoute, initOrResumeSession]);

  // Live poll every 2.5 seconds while chat drawer is open so Admin join & replies appear instantly
  useEffect(() => {
    if (!open || !session?.visitorToken || isHiddenRoute) return;

    const interval = window.setInterval(async () => {
      try {
        const res = await apiRequest<{ session: ChatSessionData }>(
          `/chat/session/${encodeURIComponent(session.visitorToken)}`
        );
        setSession(res.session);
      } catch {
        // ignore transient network drop
      }
    }, 2500);

    return () => window.clearInterval(interval);
  }, [open, session?.visitorToken, isHiddenRoute]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [session?.messages.length, open]);

  if (isHiddenRoute) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !session || sending) return;
    setSending(true);
    setInput('');
    try {
      const res = await apiRequest<{ session: ChatSessionData }>(
        `/chat/session/${encodeURIComponent(session.visitorToken)}/message`,
        {
          method: 'POST',
          body: JSON.stringify({
            body: trimmed,
            ...(user ? { visitorName: user.fullName, visitorEmail: user.email } : {}),
          }),
        }
      );
      setSession(res.session);
    } catch {
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleRequestAdmin = async () => {
    if (!session || requestingAdmin) return;
    setRequestingAdmin(true);
    try {
      const res = await apiRequest<{ session: ChatSessionData }>(
        `/chat/session/${encodeURIComponent(session.visitorToken)}/request-admin`,
        { method: 'POST' }
      );
      if (res.session) {
        setSession(res.session);
      }
    } finally {
      setRequestingAdmin(false);
    }
  };

  const statusLabel =
    session?.status === 'ADMIN_JOINED'
      ? 'Live Admin Connected'
      : session?.status === 'ADMIN_REQUESTED'
        ? 'Admin Requested'
        : 'Academy Assistant';

  return (
    <div className="no-print fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-50">
      {!open ? (
        isDockedRoute ? null : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open Support Chat"
            className="inline-flex items-center gap-2.5 rounded-full bg-[#0a192f] text-white px-5 py-3.5 text-xs font-bold shadow-[0_12px_35px_rgba(10,25,47,0.28)] hover:bg-[#00994d] transition-all cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4 text-[#00ff88] shrink-0" />
            <span>Need Help?</span>
          </button>
        )
      ) : (
        <div className="w-[calc(100vw-1.5rem)] max-w-[380px] h-[520px] max-h-[82vh] rounded-2xl border border-slate-200 bg-white shadow-[0_24px_65px_rgba(10,25,47,0.22)] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-[#0a192f] px-3.5 sm:px-4 py-3 text-white flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">ExtremeSolutions Support</div>
              <div className="text-[11px] text-[#00ff88] font-medium truncate">{statusLabel}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {session && session.status !== 'ADMIN_JOINED' && (
                <button
                  type="button"
                  onClick={handleRequestAdmin}
                  disabled={requestingAdmin || session.status === 'ADMIN_REQUESTED'}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full border border-[#00ff88]/40 bg-[#00ff88]/10 px-2.5 py-1 text-[10px] font-bold text-[#00ff88] hover:bg-[#00ff88]/20 disabled:opacity-60 cursor-pointer"
                >
                  <UserCheck className="w-3 h-3 shrink-0" />
                  <span>{session.status === 'ADMIN_REQUESTED' ? 'Requested' : 'Request Admin'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Support Chat"
                className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-[#f8fafc]">
            {(session?.messages || []).map((msg) => {
              if (msg.senderType === 'SYSTEM') {
                return (
                  <div
                    key={msg.id}
                    className="text-center text-[11px] text-slate-500 bg-white border border-slate-200 rounded-lg px-3 py-2 break-words"
                  >
                    {msg.body}
                  </div>
                );
              }
              const isUser = msg.senderType === 'USER';
              const isAdmin = msg.senderType === 'ADMIN';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <span className="text-[10px] font-semibold text-slate-400 mb-1 px-1">
                    {msg.senderName}
                  </span>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-[#0a192f] text-white rounded-br-sm'
                        : isAdmin
                          ? 'bg-[#00994d] text-white rounded-bl-sm'
                          : 'bg-white border border-slate-200 text-[#0a192f] rounded-bl-sm'
                    }`}
                  >
                    {msg.body}
                  </div>
                </div>
              );
            })}
            {sending && (
              <div className="text-[11px] text-slate-400 px-1">Sending...</div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSend}
            className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or message support..."
              className="flex-1 rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-xs text-[#0a192f] focus:bg-white focus:border-[#00994d] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="rounded-xl bg-[#0a192f] p-2.5 text-white hover:bg-[#00994d] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
