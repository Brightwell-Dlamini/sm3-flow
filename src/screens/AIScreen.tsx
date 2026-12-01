import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AIScreen() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnswer("Configure VITE_GEMINI_API_KEY and wire an Edge Function or client call for production AI insights.");
  };

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">AI Assistant</h1>
      <form onSubmit={ask} className="flex gap-2">
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about your business metrics..." className="bg-slate-900 border-slate-800 text-slate-200" />
        <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500">Ask</Button>
      </form>
      {answer && <div className="bg-[#0a0c14] border border-slate-800/60 rounded-2xl p-6 text-slate-300 text-sm">{answer}</div>}
    </div>
  );
}
