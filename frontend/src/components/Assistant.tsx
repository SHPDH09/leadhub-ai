import { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { api } from '../services/api';
import { Button } from './Button';

interface AssistantProps {
  onClose?: () => void;
}

export function Assistant({ onClose }: AssistantProps) {
  const { t, language } = useLanguage();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendQuestion = async (q: string) => {
    if (!q.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await api.assistant.chat(q, language);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: language === 'hi'
            ? 'क्षमा करें, कुछ गलत हो गया। कृपया पुनः प्रयास करें।'
            : 'Sorry, something went wrong. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      alert(language === 'hi' ? 'आपके ब्राउज़र में वॉइस इनपुट समर्थित नहीं है' : 'Voice input not supported');
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.interimResults = false;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript;
      setQuestion(transcript);
      sendQuestion(transcript);
    };

    recognition.start();
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-bold">🤖 {t('assistant')}</h2>
          <button onClick={onClose} className="text-2xl text-gray-400 hover:text-gray-600">×</button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 && (
            <div className="text-center text-gray-500 py-8">
              <p className="text-4xl mb-3">🌾</p>
              <p>{language === 'hi' ? 'अपना प्रश्न पूछें' : 'Ask your question'}</p>
              <p className="text-sm mt-2">
                {language === 'hi'
                  ? '"मेरे लिए कौन से benefits हैं?"'
                  : '"What benefits are available for me?"'}
              </p>
            </div>
          )}
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-base whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-primary-600 text-white rounded-br-md'
                    : 'bg-gray-100 text-gray-800 rounded-bl-md'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 px-4 py-3 rounded-2xl text-gray-500">{t('loading')}</div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t safe-bottom">
          <div className="flex gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendQuestion(question)}
              placeholder={t('askQuestion')}
              className="flex-1 px-4 py-3 border-2 border-gray-200 rounded-xl text-base outline-none focus:border-primary-500"
            />
            <button
              onClick={startVoiceInput}
              className={`p-3 rounded-xl text-xl ${listening ? 'bg-red-100 animate-pulse' : 'bg-primary-100'}`}
              title={t('voiceInput')}
            >
              🎤
            </button>
            <Button size="md" onClick={() => sendQuestion(question)} disabled={loading}>
              ➤
            </Button>
          </div>
          <p className="text-xs text-gray-400 mt-2 text-center">{t('disclaimer')}</p>
        </div>
      </div>
    </div>
  );
}
