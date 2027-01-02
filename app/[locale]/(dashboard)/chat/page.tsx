"use client";

import { FormEvent, useEffect, useState, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuthStore, type SupportedLanguage } from "@/lib/auth-store";
import { useAuthModalStore } from "@/lib/auth-modal-store";
import { useAnonymousModalStore } from "@/lib/anonymous-modal-store";
import { useAnonymousTimerStore } from "@/lib/anonymous-timer-store";
import { useChatStore } from "@/lib/chat-store";
import { conversationApi, chatApi, authApi, type ConversationSummary } from "@/lib/api";
import { normalizeUser } from "@/lib/api-config";
import { useVoice } from "@/lib/use-voice";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { Button } from "@/components/ui/Button";
import { Shield, Zap, KeyRound } from "lucide-react";

import { UserMessage } from "@/components/chat/UserMessage";
import { AssistantMessage } from "@/components/chat/AssistantMessage";
import { ChatLearningLinks } from "@/components/chat/ChatLearningLinks";
import { ChatSidebar } from "@/components/chat/ChatSidebar";

const LOCALE_TO_LANG: Record<string, string> = {
  en: "english",
  hi: "hindi",
  bn: "bengali",
  mr: "marathi",
  ta: "tamil",
  te: "telugu",
  kn: "kannada",
  gu: "gujarati",
  pa: "punjabi",
  or: "odia",
};

function ChatInner() {
  const t = useTranslations("Chat");
  const tA11y = useTranslations("A11y");
  const locale = useLocale();
  
  const { user, token, login } = useAuthStore();
  const preferredLocale = user?.language || locale || "en";
  const openAnonymousModal = useAnonymousModalStore((s) => s.openModal);
  const { isExpired, isPaid, openPaywall } = useAnonymousTimerStore();
  const { messages, isTyping, sessionId, setMessages, setTyping, clearChat, setSessionId } = useChatStore();
  // Use the account language selected during onboarding for synthesized speech.
  const { speak } = useVoice((preferredLocale in LOCALE_TO_LANG ? preferredLocale : "en") as SupportedLanguage);
  
  const sending = useRef(false);
  const selection = useRef(0);
  const [chatError, setChatError] = useState("");
  const [input, setInput] = useState("");
  const [inputMode, setInputMode] = useState<"text" | "voice">("text");
  
  const searchParams = useSearchParams();


  // Determine active language from locale or user profile
  const activeLanguage = LOCALE_TO_LANG[preferredLocale] || "english";

  // Pre-populate input if URL contains ?prompt=
  useEffect(() => {
    const promptParam = searchParams?.get("prompt");
    if (promptParam) {
      setInput(promptParam.slice(0, 4000));
    }
  }, [searchParams]);

  const handleRecordingComplete = async (audioBlob: Blob) => {
    let activeToken = token;
    if (!activeToken) {
      try {
        const anonRes = await authApi.createAnonymous(activeLanguage);
        activeToken = anonRes.access_token;
        const normalized = normalizeUser(anonRes.user, "");
        normalized.onboardingComplete = true;
        login(normalized, activeToken, anonRes.refresh_token);
      } catch {
        useAuthModalStore.getState().openAuthModal("chat");
        return;
      }
    }
    try {
      const langCode = preferredLocale;
      
      const res = await chatApi.transcribeVoice(audioBlob, activeToken, langCode);
      if (res.text) {
        setInput((prev) => prev ? prev + " " + res.text : res.text);
        setInputMode("voice");
      }
    } catch (err) {
      console.error("Transcription failed", err);
      if (err instanceof Error && "status" in err && err.status === 402) openPaywall();
      else setChatError(err instanceof Error ? err.message : "Transcription failed.");
    }
  };
  
  const { state: recordingState, startRecording, stopRecording } = useAudioRecorder({
    maxDurationSeconds: 60,
    onRecordingComplete: handleRecordingComplete,
    onError: (err) => alert(err),
  });
  
  // Conversations sidebar
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);

  // Refs for scrolling
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setConversations([]);
    setChatError("");
    setIsSidebarOpen(false);
  }, [user?.id]);

  // Fetch conversations on load
  useEffect(() => {
    if (token) {
      conversationApi.getConversations(token).then((list) => {
        setConversations(list);
      }).catch(console.error);
    }
  }, [token]);

  const fetchConversationDetail = async (id: string) => {
    if (!token || sending.current) return;
    const version = ++selection.current;
    setChatError("");
    try {
      const detail = await conversationApi.getConversation(id, token);
      if (version !== selection.current) return;
      setSessionId(detail.conversation.id);
      setMessages(detail.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        citations: m.citations,
        created_at: m.created_at,
      })));
    } catch (e) {
      if (version === selection.current) setChatError(e instanceof Error ? e.message : "Could not open conversation.");
    }
  };

  const handleNewChat = () => {
    if (sending.current) return;
    selection.current++;
    setChatError("");
    clearChat();
  };

  // Scroll to bottom whenever messages change or typing state changes
  useEffect(() => {
    const thread = threadRef.current;
    thread?.scrollTo({ top: thread.scrollHeight, behavior: "smooth" });
  }, [messages, isTyping]);

  async function sendMessage(content: string, overrideMode?: "text" | "voice") {
    if (recordingState === "RECORDING" || recordingState === "PROCESSING" || recordingState === "REQUESTING_PERMISSION") return;
    const trimmed = content.trim().slice(0, 4000);
    if (!trimmed || sending.current) return;

    // Check anonymous trial timer expiration
    const isAnon = user?.isAnonymous ?? false;
    const timerStore = useAnonymousTimerStore.getState();
    if (isAnon && timerStore.isExpired && !timerStore.isPaid) {
      timerStore.openPaywall();
      return;
    }
    
    const currentMode = overrideMode || inputMode;
    sending.current = true;
    selection.current++;
    setChatError("");
    setInput("");
    setInputMode("text");
    setTyping(true);

    let activeToken = token;

    // Auto-create Sakhi AI Anonymous session if not signed in
    if (!activeToken) {
      try {
        const anonRes = await authApi.createAnonymous(activeLanguage);
        activeToken = anonRes.access_token;
        const normalized = normalizeUser(anonRes.user, "");
        normalized.onboardingComplete = true;
        login(normalized, activeToken, anonRes.refresh_token);
        setTyping(true);
      } catch (anonErr) {
        console.warn("Could not auto-start anonymous mode, falling back:", anonErr);
      }
    }

    if (!activeToken) {
      sending.current = false;
      setTyping(false);
      setInput(trimmed);
      useAuthModalStore.getState().openAuthModal("chat");
      return;
    }

    const owner = useAuthStore.getState().user?.id;
    try {
      let detail: import("@/lib/api").ApiConversationDetail;
      if (!sessionId) {
        detail = await conversationApi.createConversation(
          trimmed, 
          activeToken, 
          currentMode, 
          activeLanguage
        );
        // Add new conversation to list
        setConversations(prev => [detail.conversation, ...prev]);
      } else {
        detail = await conversationApi.sendMessage(
          sessionId, 
          trimmed, 
          activeToken, 
          currentMode,
          activeLanguage
        );
        // Update conversation list timestamp
        setConversations(prev => prev.map(c => c.id === sessionId ? detail.conversation : c));
      }
      
      setSessionId(detail.conversation.id);
      setMessages(detail.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        citations: m.citations,
        created_at: m.created_at,
      })));
      
      // Auto-speak if voice mode
      if (currentMode === "voice") {
        const lastMsg = detail.messages[detail.messages.length - 1];
        if (lastMsg) speak(lastMsg.content);
      }
    } catch (err: unknown) {
      if (owner !== useAuthStore.getState().user?.id) return;
      if (err instanceof Error && "status" in err && err.status === 402) {
        timerStore.openPaywall();
        setInput(trimmed);
        return;
      }
      setInput(trimmed);
      setInputMode(currentMode);
      setChatError(err instanceof Error ? err.message : "Could not send your message.");
    } finally {
      sending.current = false;
      if (owner === useAuthStore.getState().user?.id) setTyping(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  const quickPrompts = [
    t("quickPrompts.symptoms"),
    t("quickPrompts.irregular"),
    t("quickPrompts.nutrition"),
    t("quickPrompts.pain"),
  ];

  return (
    <div className="signature-chat flex overflow-hidden">
      <ChatSidebar 
        conversations={conversations} 
        activeId={sessionId}
        onSelect={fetchConversationDetail} 
        onNewChat={handleNewChat}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col relative w-full h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-peach/60 bg-white/80 px-4 py-3 backdrop-blur-sm z-10 shrink-0">
          <Button variant="ghost" className="md:hidden -ml-2 h-10 w-10 p-2" onClick={() => setIsSidebarOpen(true)}>
            <MenuIcon className="h-5 w-5 text-ink/70" />
          </Button>
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-rose to-berry shadow-sm border border-white">
            <span className="signature-avatar" aria-hidden="true" />
          </div>
          <div>
            <p className="font-semibold text-ink">{t("sakhiName")}</p>
            <p className="flex items-center gap-1 text-xs text-moss">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-moss" />
              General chat · <Link href={`/${locale}/health`} className="underline">Ask about your health history</Link>
            </p>
          </div>
        </div>

        {/* Message Area */}
        <div ref={threadRef} className="flex-1 overflow-y-auto px-4 py-6 scroll-smooth">
          <div className="mx-auto max-w-3xl space-y-6">
            {user?.isAnonymous && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/90 p-3.5 text-xs text-emerald-100 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-bold text-white">
                      {locale === "hi" ? "सखी AI अनाम चैट सक्रिय 🛡️" : "Sakhi AI Anonymous Chat Active"}
                    </span>
                    <p className="text-[11px] text-emerald-200/80">
                      {locale === "hi" 
                        ? "आपके सवाल पूरी तरह सुरक्षित और अनाम हैं। कोई ईमेल या नाम दर्ज नहीं किया जाता।"
                        : "Messages & questions are end-to-end decoupled. No email or name stored."}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openAnonymousModal("shield")}
                    className="rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors flex items-center gap-1"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>{locale === "hi" ? "रिकवरी की" : "Recovery Key"}</span>
                  </button>
                  {!isPaid && (
                    <button
                      type="button"
                      onClick={openPaywall}
                      className="rounded-xl bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-bold text-ink transition-colors flex items-center gap-1"
                    >
                      <Zap className="h-3.5 w-3.5 fill-current" />
                      <span>{isExpired ? (locale === "hi" ? "अनलॉक करें (₹99)" : "Unlock (₹99)") : (locale === "hi" ? "अपग्रेड करें" : "Upgrade")}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {!token && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-peach/80 bg-gradient-to-r from-blush/60 via-white to-peach/40 p-3.5 text-xs text-ink shadow-2xs">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    <strong>{locale === "hi" ? "निजी गेस्ट चैट:" : "Private Guest Chat:"}</strong>{" "}
                    {locale === "hi" 
                      ? "बिना लॉग इन किए कोई भी सवाल पूछें! अनाम मोड में आपकी निजता 100% सुरक्षित है।" 
                      : "You can ask any question without logging in! We protect your privacy in Anonymous Mode."}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      authApi.createAnonymous(activeLanguage).then((res) => {
                        const normalized = normalizeUser(res.user, "");
                        normalized.onboardingComplete = true;
                        login(normalized, res.access_token, res.refresh_token);
                        openAnonymousModal("shield");
                      }).catch((error: Error) => setChatError(error.message));
                    }}
                    className="rounded-xl border border-emerald-600/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-800 transition-all"
                  >
                    {locale === "hi" ? "अनाम ट्रैक करें 🛡️" : "Track Anonymously 🛡️"}
                  </button>
                  <button
                    type="button"
                    onClick={() => useAuthModalStore.getState().openAuthModal("chat")}
                    className="rounded-xl bg-berry px-3 py-1.5 font-semibold text-white shadow-2xs hover:bg-berry/90 transition-all active:scale-[0.99]"
                  >
                    {locale === "hi" ? "साइन इन करें" : "Sign In"}
                  </button>
                </div>
              </div>
            )}

            {messages.length === 0 && (
              <div className="flex flex-col items-center gap-6 py-12 text-center animate-in fade-in zoom-in duration-500">
                <div className="h-24 w-24 rounded-full bg-gradient-to-br from-rose to-berry shadow-lg border-4 border-white flex items-center justify-center">
                  <span className="signature-avatar" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-ink">
                    {t("welcomeHi", { name: user?.name ?? t("welcomeFallback") })}
                  </p>
                  <p className="text-ink/60 mt-2 max-w-md mx-auto">
                    {t("inputPlaceholder")}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 mt-4 max-w-2xl">
                  {quickPrompts.map((p) => (
                    <button
                      key={p}
                      onClick={() => sendMessage(p)}
                      className="rounded-full border border-berry/20 bg-white px-4 py-2.5 text-sm font-medium text-ink transition-all hover:border-berry/40 hover:bg-blush shadow-sm hover:shadow-md"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, index) => (
              msg.role === "user" ? (
                <UserMessage key={msg.id} message={msg} />
              ) : (
                <div key={msg.id}>
                  <AssistantMessage
                    message={msg}
                    isSpeaking={false}
                    onSpeak={speak}
                    onCopy={() => {}}
                  />
                  {index === messages.length - 1 && messages[index - 1]?.role === "user" && (
                    <ChatLearningLinks question={messages[index - 1].content} answer={msg.content} />
                  )}
                </div>
              )
            ))}

            {isTyping && (
              <div className="flex gap-2 justify-start animate-in fade-in duration-300">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center self-end rounded-full bg-gradient-to-br from-rose to-berry shadow-sm border border-white">
                  <span className="signature-avatar" aria-hidden="true" />
                </div>
                <div className="rounded-3xl rounded-bl-sm border border-peach/60 bg-white px-5 py-4 shadow-sm flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-berry/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="h-2 w-2 rounded-full bg-berry/60 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="h-2 w-2 rounded-full bg-berry/80 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
            
            <div className="h-2" />
          </div>
        </div>

        {/* Input Area */}
        <div className="border-t border-peach/60 bg-white/80 backdrop-blur-md p-4 shrink-0">
          <div className="mx-auto max-w-3xl relative">
            {chatError && <p role="alert" className="mb-2 text-sm text-berry">{chatError}</p>}
            <form onSubmit={handleSubmit} className="flex gap-2 items-end">
              <div className="relative flex-1">
                <textarea
                  aria-label="Message Sakhi"
                  maxLength={4000}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setInputMode("text");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      sendMessage(input);
                    }
                  }}
                  placeholder={t("inputPlaceholder")}
                  rows={Math.min(Math.max(input.split("\n").length, 1), 5)}
                  className="w-full resize-none rounded-3xl border border-peach/70 bg-white px-5 py-3.5 pr-12 text-sm text-ink placeholder:text-ink/40 focus:border-berry/50 focus:outline-none focus:ring-2 focus:ring-berry/20 shadow-sm"
                />
                {true && (
                  <button
                    type="button"
                    onClick={recordingState === "RECORDING" ? stopRecording : startRecording}
                    aria-label={recordingState === "RECORDING" ? "Stop recording" : "Record a voice message"}
                    disabled={isTyping || recordingState === "PROCESSING" || recordingState === "REQUESTING_PERMISSION"}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full transition-all ${
                      recordingState === "RECORDING"
                        ? "bg-berry text-white animate-pulse"
                        : "bg-peach/20 text-berry hover:bg-peach/50"
                    }`}
                  >
                    <MicIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Button
                type="submit"
                disabled={!input.trim() || isTyping || recordingState === "PROCESSING"}
                className="rounded-full h-12 w-12 p-0 shrink-0 bg-berry hover:bg-berry-dark text-white shadow-md transition-transform active:scale-95 flex items-center justify-center"
                aria-label={tA11y("sendMessage")}
              >
                <SendIcon className="h-5 w-5" aria-hidden="true" />
              </Button>
            </form>
            {(recordingState === "RECORDING" || recordingState === "PROCESSING") && (
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 flex items-center justify-center gap-2 text-xs font-medium text-berry bg-white/90 px-3 py-1 rounded-full shadow-sm border border-peach/50">
                <span className="h-2 w-2 animate-pulse rounded-full bg-berry" />
                {recordingState === "RECORDING" ? t("listening") : "Processing audio..."}
              </div>
            )}
            <p className="mt-2 text-center text-[10px] sm:text-xs text-ink/40">
              {t("disclaimer")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Icons
function SendIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function MicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[80vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-berry/30 border-t-berry" />
        </div>
      }
    >
      <ChatInner />
    </Suspense>
  );
}
