import { useState, useRef, useEffect } from "react";
import axios from "axios";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Bot, User, Sparkles } from "lucide-react";
import { toast } from "sonner";

export default function AIScreen() {
  const [messages, setMessages] = useState([
      { role: 'assistant', content: 'Hello! I am the SM3-Flow Business Brain. I have full context of your database (tasks, invoices, projects). Ask me anything.' }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await axios.post("/api/ai", { question: input });
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.answer }]);
    } catch (e) {
      toast.error("Failed to connect to AI server.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto h-screen flex flex-col animate-in fade-in duration-500 relative z-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2 flex items-center gap-2 text-white">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
               <Sparkles className="w-4 h-4 text-white" />
            </div>
            Decision Engine
        </h1>
        <p className="text-slate-400">Phase 2 AI: Insight & Recommendations based on real-time data.</p>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col bg-[#0a0c14] border-slate-800/60 rounded-3xl shadow-2xl">
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-transparent">
              {messages.map((msg, idx) => (
                  <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${msg.role === 'user' ? 'bg-slate-800 border-slate-700/40 text-slate-300' : 'bg-gradient-to-tr from-indigo-600 to-blue-400 p-[1px] border-none shadow-lg shadow-indigo-500/20'}`}>
                          {msg.role === 'user' ? <User className="w-4 h-4" /> : (
                              <div className="w-full h-full rounded-full bg-[#0a0c14] flex items-center justify-center text-white">
                                 <Bot className="w-4 h-4" />
                              </div>
                          )}
                      </div>
                      <div className={`px-5 py-4 rounded-2xl max-w-[80%] ${msg.role === 'user' ? 'bg-slate-800 shadow-sm border border-slate-700/40 text-slate-200' : 'bg-indigo-500/10 text-indigo-100 border border-indigo-500/20 shadow-inner shadow-indigo-500/5'}`}>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      </div>
                  </div>
              ))}
              {isLoading && (
                  <div className="flex gap-4">
                     <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-blue-400 p-[1px] shadow-lg shadow-indigo-500/20 flex items-center justify-center shrink-0">
                         <div className="w-full h-full rounded-full bg-[#0a0c14] flex items-center justify-center text-white">
                            <Bot className="w-4 h-4" />
                         </div>
                     </div>
                      <div className="px-5 py-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 shadow-inner">
                          <div className="flex gap-1 items-center h-5">
                              <span className="w-1.5 h-1.5 bg-indigo-400 animate-pulse rounded-full"></span>
                              <span className="w-1.5 h-1.5 bg-indigo-400 animate-pulse rounded-full delay-150"></span>
                              <span className="w-1.5 h-1.5 bg-indigo-400 animate-pulse rounded-full delay-300"></span>
                          </div>
                      </div>
                  </div>
              )}
              <div ref={bottomRef} />
          </div>
          
          <div className="p-4 bg-[#0a0c14] border-t border-slate-800/60 z-10">
              <form 
                onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
                className="flex items-center gap-3 bg-[#05060a] border border-slate-800/60 rounded-2xl p-2"
              >
                  <Input 
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Ask about project risks, overworked employees, or cashflow..."
                      className="flex-1 bg-transparent border-none text-slate-200 placeholder:text-slate-600 focus-visible:ring-0 px-3 shadow-none"
                  />
                  <Button type="submit" size="icon" className="rounded-xl shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 border-none w-10 h-10" disabled={isLoading || !input.trim()}>
                      <Send className="w-4 h-4" />
                  </Button>
              </form>
          </div>
      </Card>
    </div>
  );
}
