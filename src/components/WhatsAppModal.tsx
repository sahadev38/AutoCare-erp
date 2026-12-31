import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import { buildWhatsAppUrl, WaLang } from '../utils/whatsapp';

export interface WhatsAppModalData {
  title: string;
  recipientName: string;
  phone: string;
  getMessage: (lang: WaLang) => string;
}

interface WhatsAppModalProps {
  data: WhatsAppModalData | null;
  onClose: () => void;
}

export function WhatsAppModal({ data, onClose }: WhatsAppModalProps) {
  const [lang, setLang] = useState<WaLang>('ne');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!data) return;
    setPhone(data.phone);
    setMessage(data.getMessage(lang));
    setCopied(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!data) return null;

  const handleLangChange = (next: WaLang) => {
    setLang(next);
    setMessage(data.getMessage(next));
    setCopied(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback noop
    }
  };

  const waUrl = buildWhatsAppUrl(phone, message);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 no-print">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden text-xs">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-emerald-50">
          <div className="flex items-center gap-2 text-emerald-900">
            <MessageCircle className="w-4 h-4 text-emerald-700" />
            <div>
              <h3 className="text-sm font-semibold">{data.title}</h3>
              <p className="text-[11px] text-emerald-800/80">To: {data.recipientName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-500 hover:text-slate-900 rounded"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-0.5 bg-slate-100 rounded border border-slate-200">
              <button
                type="button"
                onClick={() => handleLangChange('ne')}
                className={`px-3 py-1.5 font-semibold rounded transition-colors ${
                  lang === 'ne' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Nepali (Romanized)
              </button>
              <button
                type="button"
                onClick={() => handleLangChange('en')}
                className={`px-3 py-1.5 font-semibold rounded transition-colors ${
                  lang === 'en' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>
            <span className="text-[11px] text-slate-400">Editable before sending</span>
          </div>

          <label className="block space-y-1">
            <span className="font-medium text-slate-700">WhatsApp Number (+977 auto-added for 10 digits)</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98XXXXXXXX"
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-slate-700">Message Preview</span>
            <textarea
              rows={8}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2.5 text-xs leading-relaxed border border-slate-300 rounded bg-slate-50/50 focus:outline-none focus:ring-1 focus:ring-emerald-700 focus:bg-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Text'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
