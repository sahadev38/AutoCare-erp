import React, { useEffect, useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import { UserRole } from '../types/erp';
import { ROLE_DEFINITIONS } from '../data/seedData';

interface PinLockModalProps {
  open: boolean;
  targetRole: UserRole;
  expectedPin: string;
  title?: string;
  onSuccess: () => void;
  onCancel?: () => void;
  allowCancel?: boolean;
}

export function PinLockModal({
  open,
  targetRole,
  expectedPin,
  title,
  onSuccess,
  onCancel,
  allowCancel = true,
}: PinLockModalProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (open) {
      setDigits('');
      setError(false);
    }
  }, [open, targetRole]);

  const submitPin = (candidate: string) => {
    if (candidate === expectedPin) {
      setDigits('');
      setError(false);
      onSuccess();
    } else {
      setError(true);
      setDigits('');
    }
  };

  const pushDigit = (d: string) => {
    if (digits.length >= 4) return;
    setError(false);
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) {
      setTimeout(() => submitPin(next), 120);
    }
  };

  const handleBackspace = () => {
    setError(false);
    setDigits((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape' && allowCancel && onCancel) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, digits, expectedPin, allowCancel]);

  if (!open) return null;

  const def = ROLE_DEFINITIONS[targetRole];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 no-print">
      <div className="w-full max-w-xs bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden text-center">
        <div className="px-5 pt-5 pb-3 relative">
          {allowCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="absolute right-3 top-3 p-1 text-slate-400 hover:text-slate-700 rounded"
              aria-label="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-700 mb-2.5">
            <Lock className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">{title || `Enter 4-Digit PIN`}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unlock <strong className="text-slate-800">{def.label}</strong>
          </p>
        </div>

        {/* 4 PIN dots */}
        <div className="flex items-center justify-center gap-3 py-3">
          {[0, 1, 2, 3].map((i) => {
            const filled = i < digits.length;
            return (
              <div
                key={i}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-colors ${
                  error
                    ? 'border-red-500 bg-red-100'
                    : filled
                      ? 'border-emerald-700 bg-emerald-700'
                      : 'border-slate-300 bg-white'
                }`}
              />
            );
          })}
        </div>

        {error && (
          <div className="text-[11px] font-semibold text-red-600 pb-2">
            Incorrect PIN. Try again.
          </div>
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2 p-4 pt-1 bg-slate-50 border-t border-slate-100">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => pushDigit(k)}
              className="py-3 text-base font-mono font-semibold text-slate-900 bg-white border border-slate-200 rounded-md hover:bg-slate-100 active:bg-emerald-50"
            >
              {k}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setDigits('');
              setError(false);
            }}
            className="py-3 text-xs font-medium text-slate-500 bg-white border border-slate-200 rounded-md hover:bg-slate-100"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => pushDigit('0')}
            className="py-3 text-base font-mono font-semibold text-slate-900 bg-white border border-slate-200 rounded-md hover:bg-slate-100 active:bg-emerald-50"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="py-3 flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100"
            aria-label="Backspace"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
