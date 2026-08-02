import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../../hooks/authContext';
import { getToken } from '../../../utils/auth';
import { MessageSquare, X, Send, Bot, Loader2, ChevronRight, CheckCircle2, FileText, Plus, Menu } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const GuidedStepper = ({ steps }) => {
  const [currentStep, setCurrentStep] = useState(0);

  if (!steps || steps.length === 0) return null;
  const isComplete = currentStep >= steps.length;

  return (
    <div className="mt-3 bg-card rounded-xl border border-border overflow-hidden">
      <div className="bg-muted px-3 py-2 border-b border-border flex justify-between items-center">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {isComplete ? 'Process Complete' : `Step ${currentStep + 1} of ${steps.length}`}
        </span>
      </div>
      <div className="p-3">
        {isComplete ? (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <CheckCircle2 className="w-8 h-8 text-primary mb-2" />
            <p className="text-sm text-foreground font-medium">You have completed all the steps!</p>
            <Button variant="outline" size="sm" onClick={() => setCurrentStep(0)} className="mt-3 text-xs h-7">
              Review Steps
            </Button>
          </div>
        ) : (
          <div className="animate-in fade-in slide-in-from-right-4 duration-300">
            <p className="text-sm text-foreground leading-relaxed">{steps[currentStep]}</p>
            <div className="mt-4 flex justify-end">
              <Button onClick={() => setCurrentStep(prev => prev + 1)} size="sm" className="h-7 text-xs bg-primary hover:bg-primary/90 text-primary-foreground">
                {currentStep === steps.length - 1 ? 'Finish' : 'Next Step'}
                <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default function ChatPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [messages, setMessages] = useState([
    { id: 1, type: 'bot', text: 'Hi there! How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const messagesEndRef = useRef(null);

  const base_url = "http://127.0.0.1:5000";

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  useEffect(() => {
    // Clear active chat state whenever user identity changes
    setSessions([]);
    setCurrentSessionId(null);
    setMessages([{ id: 1, type: 'bot', text: 'Hi there! How can I help you today?' }]);

    if (user?.id) {
      loadSessions();
    }
  }, [user?.id]);

  const loadSessions = async () => {
    const token = getToken();
    try {
      const res = await fetch(`${base_url}/api/v1/chat/sessions`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch (e) {
      console.error("Failed to load sessions", e);
    }
  };

  const loadSessionMessages = async (sessionId) => {
    const token = getToken();
    setCurrentSessionId(sessionId);
    setIsLoading(true);
    try {
      const res = await fetch(`${base_url}/api/v1/chat/sessions/${sessionId}/messages`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const formatted = data.messages.map(m => ({
          id: m.id,
          type: m.role === 'user' ? 'user' : 'bot',
          text: m.content,
          mode: m.mode,
          steps: m.steps,
          sources: m.sources
        }));
        if (formatted.length === 0) {
          formatted.push({ id: 1, type: 'bot', text: 'Hi there! How can I help you today?' });
        }
        setMessages(formatted);
      }
    } catch (e) {
      console.error("Failed to load messages", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    setCurrentSessionId(null);
    setMessages([{ id: Date.now(), type: 'bot', text: 'Hi there! How can I help you today?' }]);
    setInput('');
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const textToSend = input.trim();
    const userMessage = { id: Date.now(), type: 'user', text: textToSend };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    if (user) {
      // Authenticated flow
      let sessionId = currentSessionId;
      const token = getToken();
      
      try {
        if (!sessionId) {
          const createRes = await fetch(`${base_url}/api/v1/chat/sessions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ title: "New Chat" })
          });
          if (createRes.ok) {
            const newSession = await createRes.json();
            sessionId = newSession.id;
            setCurrentSessionId(sessionId);
            loadSessions(); // refresh sidebar
          }
        }

        if (sessionId) {
          const res = await fetch(`${base_url}/api/v1/chat/sessions/${sessionId}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ content: textToSend })
          });
          if (res.ok) {
            const data = await res.json();
            setMessages(prev => [...prev, {
              id: data.id,
              type: 'bot',
              text: data.content,
              mode: data.mode,
              steps: data.steps,
              sources: data.sources
            }]);
            if (messages.length <= 1) loadSessions(); // refresh title if it's the first message
          }
        }
      } catch (error) {
        setMessages(prev => [...prev, { id: Date.now(), type: 'bot', text: "Network error.", mode: 'plain', steps: [] }]);
      }
    } else {
      // Ephemeral flow
      const history = messages
        .filter(m => m.text && m.type !== 'bot' || m.id !== 1)
        .slice(-10)
        .map(m => ({
          role: m.type === 'user' ? 'user' : 'assistant',
          content: m.text
        }));

      try {
        const res = await fetch(`${base_url}/api/v1/widget/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: textToSend, history })
        });
        const data = await res.json();
        setMessages(prev => [...prev, {
          id: Date.now(),
          type: 'bot',
          text: data.answer || "Error processing request.",
          mode: data.mode,
          steps: data.steps,
          sources: data.sources
        }]);
      } catch (error) {
        setMessages(prev => [...prev, { id: Date.now(), type: 'bot', text: "Network error.", mode: 'plain', steps: [] }]);
      }
    }
    setIsLoading(false);
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-0'} flex-shrink-0 transition-all duration-300 overflow-hidden bg-card border-r border-border flex flex-col`}>
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            Chat History
          </h2>
        </div>
        <div className="p-3">
          <Button onClick={handleNewChat} className="w-full flex items-center gap-2" variant="default">
            <Plus className="w-4 h-4" /> New Chat
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {!user ? (
            <div className="text-center p-4 text-sm text-muted-foreground bg-muted/50 rounded-lg">
              <p className="mb-2">Log in to save your conversation history.</p>
              <Link to="/login"><Button variant="outline" size="sm">Log In</Button></Link>
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center p-4">No past chats yet.</p>
          ) : (
            sessions.map(s => (
              <button
                key={s.id}
                onClick={() => loadSessionMessages(s.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm truncate transition-colors ${currentSessionId === s.id ? 'bg-primary/10 text-primary font-medium' : 'text-foreground hover:bg-muted'}`}
              >
                {s.title}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-card border-b border-border flex items-center px-4 justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground">
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-semibold text-foreground">Knowledge Assistant</h1>
          </div>
          <Link to="/">
            <Button variant="ghost" size="icon" title="Back to home">
              <X className="w-5 h-5" />
            </Button>
          </Link>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-muted/20">
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.type === 'bot' && (
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mr-3 mt-0.5 shrink-0">
                    <Bot className="w-4 h-4 text-primary" />
                  </div>
                )}
                <div 
                  className={`max-w-[85%] md:max-w-[75%] p-4 text-[0.9375rem] leading-relaxed shadow-sm ${
                    msg.type === 'user' 
                      ? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-sm' 
                      : 'bg-card border border-border text-card-foreground rounded-2xl rounded-tl-sm'
                  }`}
                >
                  {msg.type === 'bot' ? (
                    <div className="prose prose-sm md:prose-base max-w-none prose-p:leading-relaxed prose-pre:bg-muted prose-pre:text-foreground">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.text}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p>{msg.text}</p>
                  )}
                  {msg.mode === 'guided' && msg.steps && msg.steps.length > 0 && (
                    <GuidedStepper steps={msg.steps} />
                  )}
                  {msg.type === 'bot' && msg.sources && msg.sources.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-border/50">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-2">Sources</span>
                      <div className="flex flex-col gap-1.5">
                        {msg.sources.map((src, i) => (
                          <Link
                            key={src.article_id || i}
                            to={`/viewer-page?slug=${src.slug}`}
                            className="flex items-center gap-2 text-sm text-primary hover:underline no-underline"
                          >
                            <FileText className="w-4 h-4 shrink-0" />
                            <span className="truncate">{src.title}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mr-3 shrink-0">
                  <Bot className="w-4 h-4 text-primary" />
                </div>
                <div className="bg-card border border-border p-4 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-3">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-sm font-medium text-muted-foreground">Thinking...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </main>

        <footer className="p-4 bg-card border-t border-border shrink-0">
          <div className="max-w-3xl mx-auto relative flex items-end gap-2">
            <div className="relative flex-1">
              <Input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask a question..."
                className="w-full rounded-2xl pl-4 pr-12 py-3 h-auto min-h-[52px] bg-muted/50 border-border focus-visible:ring-primary shadow-inner"
              />
              <Button 
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                size="icon"
                className="absolute right-1.5 bottom-1.5 h-10 w-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-md transition-all disabled:opacity-50"
              >
                <Send className="w-4 h-4 ml-0.5" />
              </Button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
