import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Zap, FileText, Loader2 } from 'lucide-react';
import { GoogleGenAI, FunctionDeclaration, Type } from '@google/genai';
import { OpenApiSpec } from '../types';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  type?: 'text' | 'action' | 'error';
  context?: string;
}

interface AIChatProps {
  spec: OpenApiSpec;
  activeFileName?: string;
  activeFileContent?: string;
  onGenerateApp: () => void;
  onFileUpdate: (newContent: string) => void;
  isAppGenerated: boolean;
}

// Function Declarations for Gemini
const generateAppTool: FunctionDeclaration = {
    name: 'generate_app',
    description: 'Generates the initial React application project structure based on the OpenAPI specification.',
    parameters: { 
        type: Type.OBJECT, 
        properties: {
            confirm: {
                type: Type.BOOLEAN,
                description: 'Confirmation to proceed with generation.'
            }
        } 
    }
};

const modifyCodeTool: FunctionDeclaration = {
    name: 'modify_code',
    description: 'Modifies the source code of the currently selected file. Use this to add features, fix bugs, or change styles based on the user request.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            instructions: {
                type: Type.STRING,
                description: 'The specific instructions for modifying the code (e.g., "Add a bar chart", "Change title").'
            }
        },
        required: ['instructions']
    }
};

const AIChat: React.FC<AIChatProps> = ({ spec, activeFileName, activeFileContent, onGenerateApp, onFileUpdate, isAppGenerated }) => {
  const [messages, setMessages] = useState<Message[]>([
    { 
      id: '1', 
      role: 'assistant', 
      text: "Hi! I'm your Gemini-powered assistant. I can help you generate a React app or fully rewrite the code of your active file. Just ask!" 
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initialize Gemini
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim()) return;

    const userText = input;
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: userText, context: activeFileName };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
        // Construct System Prompt
        const systemInstruction = `
You are an expert Frontend Engineer and React Developer. Your task is to assist users in generating and modifying React applications based on OpenAPI specifications.

Context:
- OpenAPI Title: ${spec.info.title}
- OpenAPI Version: ${spec.info.version}
- Active File: ${activeFileName || 'None'}

Rules:
1. If the user wants to create/scaffold the app, call 'generate_app'.
2. If the user wants to change/add/fix something in the CURRENT active file (${activeFileName}), call 'modify_code' with their instructions.
3. If no file is active but the user asks to modify code, ask them to select a file first.
4. Be concise.
`;

        const chatHistory = messages.map(m => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.text }]
        }));

        // Call Gemini (Conversational Agent)
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                ...chatHistory,
                { role: 'user', parts: [{ text: userText }] }
            ],
            config: {
                systemInstruction,
                tools: [{ functionDeclarations: [generateAppTool, modifyCodeTool] }]
            }
        });

        // Handle Response
        const candidate = response.candidates?.[0];
        const parts = candidate?.content?.parts || [];
        
        // 1. Check for Tool Calls
        let toolResponseMsg = "";
        const toolCalls = parts.filter(p => p.functionCall);
        
        if (toolCalls.length > 0) {
            // Execute Tool
            const call = toolCalls[0].functionCall!;
            
            if (call.name === 'generate_app') {
                onGenerateApp();
                toolResponseMsg = "Application structure generated successfully.";
            } 
            else if (call.name === 'modify_code') {
                const args = call.args as any;
                
                if (!activeFileName || !activeFileContent) {
                    toolResponseMsg = "Error: No file selected. Please select a file in the explorer first.";
                } else {
                    // --- REAL CODE REWRITE LOGIC ---
                    try {
                        setMessages(prev => [...prev, { id: 'generating', role: 'assistant', text: "Rewriting file content based on your request...", type: 'action' }]);
                        
                        // Separate "Code Writer" call
                        const rewritePrompt = `
You are a Senior React Developer. 
Rewrite the following file content to satisfy this instruction: "${args.instructions}".

Filename: ${activeFileName}

Current Content:
${activeFileContent}

IMPORTANT:
- Return ONLY the raw code for the new file.
- Do NOT wrap in markdown code fences (like \`\`\`tsx).
- Do NOT add explanations.
- Ensure all imports (like 'recharts' or 'lucide-react') are added if you introduce new components.
- Maintain the existing logic if it's not related to the instruction.
`;
                        const codeResponse = await ai.models.generateContent({
                            model: 'gemini-2.5-flash',
                            contents: [{ role: 'user', parts: [{ text: rewritePrompt }] }]
                        });

                        let newCode = codeResponse.candidates?.[0]?.content?.parts?.[0]?.text || '';
                        
                        // Cleanup Markdown if model hallucinates it despite instructions
                        newCode = newCode.replace(/^```[a-z]*\n/i, '').replace(/\n```$/, '');

                        onFileUpdate(newCode);
                        toolResponseMsg = `File ${activeFileName} updated successfully.`;
                        
                        // Remove the temp "Rewriting..." message
                        setMessages(prev => prev.filter(m => m.id !== 'generating'));

                    } catch (err: any) {
                        console.error(err);
                        toolResponseMsg = `Error rewriting code: ${err.message}`;
                    }
                }
            }

            // Send Tool Response back to Gemini for final text confirmation
            const functionResponse = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: [
                    ...chatHistory,
                    { role: 'user', parts: [{ text: userText }] },
                    { role: 'model', parts: parts }, // The model's tool call
                    { 
                        role: 'function', 
                        parts: [{ 
                            functionResponse: {
                                name: call.name,
                                response: { result: toolResponseMsg }
                            }
                        }] 
                    }
                ]
            });

            const finalTxT = functionResponse.candidates?.[0]?.content?.parts?.[0]?.text;
            setMessages(prev => [
                ...prev, 
                { id: Date.now().toString(), role: 'assistant', text: finalTxT || "Done.", type: 'action' }
            ]);

        } else {
            // 2. Regular Text Response
            const textPart = parts.find(p => p.text);
            if (textPart && textPart.text) {
                setMessages(prev => [
                    ...prev, 
                    { id: Date.now().toString(), role: 'assistant', text: textPart.text }
                ]);
            }
        }

    } catch (e: any) {
        console.error("Gemini Error:", e);
        setMessages(prev => [
            ...prev, 
            { id: Date.now().toString(), role: 'assistant', text: "I encountered an error connecting to the AI service.", type: 'error' }
        ]);
    } finally {
        setIsTyping(false);
    }
  };

  return (
    <div className="w-80 h-full bg-vscode-sidebar border-l border-vscode-border flex flex-col">
      <div className="p-3 border-b border-vscode-border flex items-center justify-between bg-vscode-activityBar">
        <div className="flex items-center gap-2 font-semibold text-gray-200">
           <Sparkles size={16} className="text-purple-400" />
           <span>Gemini Assistant</span>
        </div>
        <span className="text-[10px] bg-purple-900/50 text-purple-200 px-2 py-0.5 rounded-full border border-purple-700/50">Pro</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={scrollRef}>
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`
              w-8 h-8 rounded-full flex items-center justify-center shrink-0
              ${msg.role === 'assistant' ? 'bg-purple-600' : 'bg-vscode-accent'}
            `}>
              {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
            </div>
            <div className={`flex flex-col max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                {/* Context Badge for User Messages */}
                {msg.role === 'user' && msg.context && (
                    <div className="mb-1 text-[10px] text-gray-400 flex items-center gap-1 bg-vscode-activityBar px-2 py-0.5 rounded border border-vscode-border">
                        <FileText size={10} />
                        Context: {msg.context}
                    </div>
                )}
                
                <div className={`
                p-3 rounded-lg text-sm leading-relaxed w-full
                ${msg.role === 'assistant' ? 'bg-vscode-activityBar text-gray-300' : 'bg-vscode-highlight text-white'}
                ${msg.type === 'action' ? 'border border-purple-500/50 bg-purple-900/10' : ''}
                ${msg.type === 'error' ? 'border border-red-500/50 bg-red-900/20 text-red-200' : ''}
                `}>
                {msg.type === 'action' && <Zap size={14} className="inline mr-2 text-yellow-400 mb-1"/>}
                {msg.text}
                </div>
            </div>
          </div>
        ))}
        {isTyping && (
           <div className="flex gap-3">
             <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center shrink-0">
               <Loader2 size={16} className="animate-spin" />
             </div>
             <div className="bg-vscode-activityBar p-3 rounded-lg flex items-center gap-1">
               <span className="text-xs text-gray-400">Gemini is thinking...</span>
             </div>
           </div>
        )}
      </div>

      <div className="p-4 bg-vscode-sidebar border-t border-vscode-border">
        {activeFileName && (
            <div className="flex items-center gap-2 mb-2 text-xs text-blue-300">
                <FileText size={12} />
                <span>Active Context: <span className="font-mono">{activeFileName}</span></span>
            </div>
        )}
        <form onSubmit={handleSend} className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={activeFileName ? `Modify ${activeFileName}...` : "Ask Gemini to generate app..."}
            className="w-full bg-vscode-bg text-vscode-text pl-4 pr-10 py-3 rounded-md border border-vscode-border focus:border-purple-500 focus:ring-1 focus:ring-purple-500 focus:outline-none text-sm shadow-sm placeholder-gray-600"
          />
          <button 
            type="submit"
            disabled={!input.trim() || isTyping}
            className="absolute right-2 top-2 p-1.5 text-gray-400 hover:text-white disabled:opacity-50 transition-colors"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default AIChat;