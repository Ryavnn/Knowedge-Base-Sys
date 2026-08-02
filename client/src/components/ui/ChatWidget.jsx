import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, Loader2, ChevronRight, CheckCircle2, FileText, Plus, Maximize2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/authContext';
import { getToken } from '../../utils/auth';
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
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentStep(0)}
              className="mt-3 text-xs h-7"
            >
              Review Steps
            </Button>
          </div>
        ) : (
          <div className="animate-in fade-in slide-in-from-right-4 duration-300">
            <p className="text-sm text-foreground leading-relaxed">
              {steps[currentStep]}
            </p>
            <div className="mt-4 flex justify-end">
              <Button 
                onClick={() => setCurrentStep(prev => prev + 1)}
                size="sm"
                className="h-7 text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
              >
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

export default function ChatWidget() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [messages, setMessages] = useState([
    { id: 1, type: 'bot', text: 'Hi there! How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    // Whenever the user changes (logging out, or switching accounts directly)
    // we must clear the active chat state to prevent history leaking.
    setCurrentSessionId(null);
    setMessages([{ id: 1, type: 'bot', text: 'Hi there! How can I help you today?' }]);
  }, [user?.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleNewChat = () => {
    setCurrentSessionId(null);
    setMessages([{ id: Date.now(), type: 'bot', text: 'Hi there! How can I help you today?' }]);
    setInput('');
    setIsLoading(false);
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMessage = { id: Date.now(), type: 'user', text: input.trim() };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);

    // Build chat history for the backend (last 10 messages for context)
    const history = updatedMessages
      .slice(-10)
      .filter(m => m.text && m.type !== 'bot' || m.id !== 1)
      .map(m => ({
        role: m.type === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

    try {
      if (user) {
        let sessionId = currentSessionId;
        const token = getToken();
        
        if (!sessionId) {
          const createRes = await fetch('http://127.0.0.1:5000/api/v1/chat/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ title: "New Chat" })
          });
          if (createRes.ok) {
            const newSession = await createRes.json();
            sessionId = newSession.id;
            setCurrentSessionId(sessionId);
          }
        }

        if (sessionId) {
          const res = await fetch(`http://127.0.0.1:5000/api/v1/chat/sessions/${sessionId}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ content: userMessage.text })
          });
          const data = await res.json();
          setMessages(prev => [...prev, {
            id: data.id || Date.now() + 1,
            type: 'bot',
            text: data.content || "I'm sorry, I couldn't process that request.",
            mode: data.mode,
            steps: data.steps || [],
            sources: data.sources || []
          }]);
        }
      } else {
        const res = await fetch('http://127.0.0.1:5000/api/v1/widget/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: userMessage.text, history })
        });
        const data = await res.json();
        
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          type: 'bot',
          text: data.answer || "I'm sorry, I couldn't process that request.",
          mode: data.mode,
          steps: data.steps || [],
          sources: data.sources || []
        }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        type: 'bot',
        text: "Network error. Please try again later.",
        mode: 'plain',
        steps: []
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (location.pathname === '/chat') {
    return null;
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {isOpen && (
        <div 
          className="mb-4 w-[22rem] sm:w-[24rem] bg-background/95 backdrop-blur-xl border border-border shadow-2xl rounded-2xl flex flex-col transition-all duration-300 origin-bottom-right" 
          style={{ height: '550px', maxHeight: '80vh' }}
        >
          {/* Header */}
          <div className="bg-primary p-4 rounded-t-2xl flex justify-between items-center text-primary-foreground shadow-md">
            <div className="flex items-center gap-2.5">
              <div className="bg-primary-foreground/20 p-1.5 rounded-full">
                <Bot className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h3 className="font-semibold text-sm leading-none">Knowledge Assistant</h3>
                <span className="text-xs text-primary-foreground/80 mt-1 block">Online</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button 
                onClick={handleNewChat}
                title="New chat"
                className="hover:bg-primary-foreground/20 p-1.5 rounded-full transition-colors focus:outline-none"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  setIsOpen(false);
                  navigate('/chat');
                }}
                title="Expand to full screen"
                className="hover:bg-primary-foreground/20 p-1.5 rounded-full transition-colors focus:outline-none"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setIsOpen(false)} 
                className="hover:bg-primary-foreground/20 p-1.5 rounded-full transition-colors focus:outline-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/30">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.type === 'bot' && (
                  <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center mr-2 mt-auto mb-1 flex-shrink-0">
                    <Bot className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                )}
                <div 
                  className={`max-w-[85%] p-3 text-[0.875rem] leading-relaxed shadow-sm ${
                    msg.type === 'user' 
                      ? 'bg-primary text-primary-foreground rounded-2xl rounded-br-sm' 
                      : 'bg-card border border-border text-card-foreground rounded-2xl rounded-bl-sm'
                  }`}
                >
                  {msg.type === 'bot' ? (
                    <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-muted prose-pre:text-foreground">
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
                    <div className="mt-3 pt-2.5 border-t border-border/50">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">Sources</span>
                      <div className="flex flex-col gap-1">
                        {msg.sources.map((src, i) => (
                          <Link
                            key={src.article_id || i}
                            to={`/viewer-page?slug=${src.slug}`}
                            className="flex items-center gap-1.5 text-xs text-primary hover:underline no-underline truncate"
                            onClick={() => setIsOpen(false)}
                          >
                            <FileText className="w-3 h-3 shrink-0" />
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
                <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center mr-2 mt-auto mb-1 flex-shrink-0">
                  <Bot className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="bg-card border border-border p-3 rounded-2xl rounded-bl-sm shadow-sm flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  <span className="text-xs text-muted-foreground font-medium">Searching knowledge base...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          
          {/* Input */}
          <div className="p-3 bg-card border-t border-border rounded-b-2xl">
            <div className="relative flex items-center gap-2">
              <Input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask me anything..."
                className="flex-1 rounded-full pl-4 pr-4 h-10 shadow-sm bg-muted/50 focus-visible:ring-ring"
              />
              <Button 
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                size="icon"
                className="h-10 w-10 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-md transition-all disabled:opacity-50"
              >
                <Send className="w-4 h-4 ml-0.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
      
      {/* FAB */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`p-4 rounded-full shadow-2xl transition-all duration-300 transform hover:scale-105 ${
          isOpen 
            ? 'bg-secondary text-secondary-foreground hover:bg-secondary/90' 
            : 'bg-primary text-primary-foreground hover:shadow-primary/30'
        }`}
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
      </button>
    </div>
  );
}
