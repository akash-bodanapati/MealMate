import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

interface Message {
  sender: 'user' | 'ai';
  text: string;
  timestamp: Date;
}

const NutritionChatbot: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const { getAuthHeader } = useAuth();

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    
    const userMessage: Message = { 
      sender: 'user', 
      text: input.trim(),
      timestamp: new Date()
    };
    
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    setError('');
    
    try {
      const res = await fetch('http://localhost:5000/api/chatbot', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({ message: userMessage.text }),
      });
      
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      
      const data = await res.json();
      
      if (data.reply) {
        setMessages((prev) => [
          ...prev,
          { 
            sender: 'ai', 
            text: data.reply,
            timestamp: new Date()
          },
        ]);
      } else {
        throw new Error(data.error || 'No response received');
      }
      
    } catch (err) {
      console.error('Chatbot error:', err);
      setError('Failed to connect to the nutrition expert. Please try again.');
      setMessages((prev) => [
        ...prev,
        { 
          sender: 'ai', 
          text: 'Sorry, I could not connect to the nutrition expert. Please check your connection and try again.',
          timestamp: new Date()
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="max-w-md mx-auto my-6 bg-white rounded-xl shadow-lg flex flex-col h-[500px] border border-gray-200">
      <div className="flex items-center px-4 py-2 border-b bg-gradient-to-r from-green-100 to-green-200 rounded-t-xl">
        <span className="font-bold text-lg text-green-800">Nutrition Chatbot</span>
      </div>
      
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-2 bg-gray-50" style={{scrollbarWidth: 'thin'}}>
        {messages.length === 0 && (
          <div className="text-gray-400 text-center mt-10">
            <div className="text-2xl mb-2">👨‍⚕️</div>
            <div>Start a conversation with your nutrition expert!</div>
            <div className="text-sm mt-2">Ask about healthy meals, nutrition tips, or diet advice.</div>
          </div>
        )}
        
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.sender === 'ai' && (
              <div className="flex items-end">
                <div className="w-8 h-8 bg-green-300 rounded-full flex items-center justify-center mr-2 text-white font-bold">N</div>
                <div className="bg-green-100 text-green-900 px-4 py-2 rounded-2xl rounded-bl-none shadow max-w-xs">
                  <span className="font-semibold text-xs block mb-1">Nutrition Expert</span>
                  <div className="text-sm">{msg.text}</div>
                  <span className="text-xs text-gray-500 mt-1 block">{formatTime(msg.timestamp)}</span>
                </div>
              </div>
            )}
            {msg.sender === 'user' && (
              <div className="flex items-end">
                <div className="bg-blue-100 text-blue-900 px-4 py-2 rounded-2xl rounded-br-none shadow max-w-xs">
                  <span className="font-semibold text-xs block mb-1">You</span>
                  <div className="text-sm">{msg.text}</div>
                  <span className="text-xs text-gray-500 mt-1 block">{formatTime(msg.timestamp)}</span>
                </div>
                <div className="w-8 h-8 bg-blue-300 rounded-full flex items-center justify-center ml-2 text-white font-bold">U</div>
              </div>
            )}
          </div>
        ))}
        
        {loading && (
          <div className="flex justify-start">
            <div className="flex items-end">
              <div className="w-8 h-8 bg-green-300 rounded-full flex items-center justify-center mr-2 text-white font-bold">N</div>
              <div className="bg-green-100 text-green-900 px-4 py-2 rounded-2xl rounded-bl-none shadow max-w-xs animate-pulse">
                <span className="font-semibold text-xs block mb-1">Nutrition Expert</span>
                <span className="text-sm">Typing...</span>
              </div>
            </div>
          </div>
        )}
        
        {error && (
          <div className="text-red-500 text-xs text-center bg-red-50 p-2 rounded">
            {error}
          </div>
        )}
        
        <div ref={chatEndRef} />
      </div>
      
      <div className="p-3 border-t bg-white rounded-b-xl">
        <div className="flex items-end gap-2">
          <textarea
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-200 resize-none"
            placeholder="Ask about healthy meals, nutrition, or diet..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            rows={1}
            style={{ minHeight: '40px', maxHeight: '100px' }}
          />
          <button
            className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            onClick={sendMessage}
            disabled={loading || !input.trim()}
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              'Send'
            )}
          </button>
        </div>
        <div className="text-xs text-gray-500 mt-1">
          Press Enter to send, Shift+Enter for new line
        </div>
      </div>
    </div>
  );
};

export default NutritionChatbot; 