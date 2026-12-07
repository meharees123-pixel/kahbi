"use client";

import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { marketplacePath } from "@/lib/site-config";

type ChatSource = { title: string; href: string };
type ChatMessage = { role: "user" | "assistant"; content: string; sources?: ChatSource[] };

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  async function sendMessage(text = input) {
    const content = text.trim();
    if (!content || sending) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      const response = await fetch(marketplacePath("/api/support-chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-8).map(({ role, content: message }) => ({ role, content: message })) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "I’m having a moment. Please try again.");
      const sources = Array.isArray(result.sources)
        ? result.sources.filter((source: unknown): source is ChatSource => !!source
          && typeof source === "object"
          && typeof (source as ChatSource).title === "string"
          && typeof (source as ChatSource).href === "string"
          && (source as ChatSource).href.startsWith("/")
          && !(source as ChatSource).href.startsWith("//"))
        : [];
      setMessages((current) => [...current, { role: "assistant", content: result.reply, sources }]);
    } catch (error) {
      setMessages((current) => [...current, { role: "assistant", content: error instanceof Error ? error.message : "I’m having a moment. Please try again." }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="support-widget">
        <AnimatePresence>
          {open && <motion.section className="support-panel" initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.97 }} transition={{ duration: 0.2 }} aria-labelledby="support-chat-title">
          <div className="support-head"><span className="support-k" aria-hidden="true">k</span><span><b id="support-chat-title">A little help, KABHI style.</b><small>KABHI MARKETPLACE GUIDE</small></span><button aria-label="Close chat" onClick={() => setOpen(false)}>×</button></div>
          <div className="support-messages" aria-live="polite">
            <div className="support-message support-answer">Hi there! Ask me about KABHI, restaurant partnerships, pricing, or how the marketplace works. ✳</div>
            {messages.map((message, index) => <div className={`support-message ${message.role === "user" ? "support-user" : "support-answer"}`} key={`${index}-${message.content}`}>
              <span>{message.content}</span>
              {message.sources && message.sources.length > 0 && <div className="support-sources"><small>Helpful pages</small>{message.sources.map((source) => <Link href={source.href} key={`${source.href}-${source.title}`}>{source.title} ↗</Link>)}</div>}
            </div>)}
            {sending && <div className="support-message support-answer typing">Finding the right answer<span>…</span></div>}
          </div>
          {messages.length === 0 && <div className="support-prompts"><button onClick={() => void sendMessage("How can I register my restaurant?")}>How do I partner?</button><button onClick={() => void sendMessage("What is KABHI?")}>What is KABHI?</button></div>}
          <form className="support-compose" onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask us anything…" aria-label="Message KABHI support" maxLength={500} /><button disabled={!input.trim() || sending} aria-label="Send message">↑</button></form>
          <div className="support-boundary">Marketplace support only · We can’t access or change orders.</div>
          </motion.section>}
        </AnimatePresence>
        <button className={`support-launcher${open ? " launcher-open" : ""}`} aria-expanded={open} aria-label={open ? "Close KABHI support" : "Open KABHI support"} onClick={() => setOpen(!open)}><span aria-hidden="true">{open ? "×" : "✳"}</span><b>{open ? "Close" : "Ask KABHI"}</b></button>
      </div>
    </MotionConfig>
  );
}
