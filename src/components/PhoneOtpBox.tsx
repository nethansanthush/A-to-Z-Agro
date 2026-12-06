import { useState } from 'react';
import { ShieldCheck, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';

interface PhoneOtpBoxProps {
  phone: string;
  purpose: 'registration' | 'profile_edit' | 'portal_login';
  profileId?: string;
  onVerified: (result: { phone: string; verificationToken: string }) => void;
  disabledPhoneInput?: boolean;
  onPhoneChange?: (val: string) => void;
}

export function PhoneOtpBox({
  phone,
  purpose,
  profileId,
  onVerified,
  disabledPhoneInput = false,
  onPhoneChange,
}: PhoneOtpBoxProps) {
  const [step, setStep] = useState<'idle' | 'sent' | 'verified'>('idle');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [devPreview, setDevPreview] = useState('');

  async function handleRequestOtp() {
    setError('');
    setInfo('');
    setDevPreview('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        phone: string;
        expiresInMinutes: number;
        smsProviderConfigured: boolean;
        devOtpPreview?: string;
      }>('/api/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone, purpose, profileId }),
      });

      setStep('sent');
      if (res.smsProviderConfigured) {
        setInfo(`A 6-digit verification code has been sent via SMS to ${res.phone}.`);
      } else {
        setInfo(
          `OTP generated (valid ${res.expiresInMinutes} min). Configure SMS_PROVIDER (Notify.lk / Twilio) in server .env for live SMS delivery.`
        );
      }
      if (res.devOtpPreview) {
        setDevPreview(res.devOtpPreview);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; phone: string; verificationToken: string }>(
        '/api/otp/verify',
        {
          method: 'POST',
          body: JSON.stringify({ phone, purpose, code }),
        }
      );
      setStep('verified');
      onVerified({ phone: res.phone, verificationToken: res.verificationToken });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-[#d6e2d6] bg-[#f6faf7] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#143d27]">
          <ShieldCheck className="w-4 h-4 text-[#c6a34f]" />
          <span>Phone OTP Verification</span>
        </div>
        {step === 'verified' && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#143d27] bg-[#dcefe1] px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Verified
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="tel"
          value={phone}
          disabled={disabledPhoneInput || step === 'verified'}
          onChange={(e) => onPhoneChange?.(e.target.value)}
          placeholder="077XXXXXXX"
          className="flex-1 rounded-xl border border-[#cfdcd0] bg-white px-3.5 py-2 text-sm disabled:bg-[#eef2ee] disabled:text-[#4e6154]"
        />
        {step !== 'verified' && (
          <button
            type="button"
            disabled={loading || !phone.trim()}
            onClick={handleRequestOtp}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-50 text-white text-sm font-medium shrink-0"
          >
            <Send className="w-3.5 h-3.5 text-[#c6a34f]" />
            <span>{step === 'sent' ? 'Resend OTP' : 'Send OTP'}</span>
          </button>
        )}
      </div>

      {step === 'sent' && (
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter 6-digit OTP code"
            className="flex-1 rounded-xl border border-[#cfdcd0] bg-white px-3.5 py-2 text-sm tracking-widest"
          />
          <button
            type="button"
            disabled={loading || code.trim().length !== 6}
            onClick={handleVerifyOtp}
            className="px-4 py-2 rounded-xl bg-[#c6a34f] hover:bg-[#b5923f] disabled:opacity-50 text-[#0d130f] text-sm font-semibold shrink-0"
          >
            Verify Code
          </button>
        </div>
      )}

      {info && <p className="text-xs text-[#30523d]">{info}</p>}
      {devPreview && (
        <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-3 py-2">
          <strong>Development OTP Preview:</strong> <code>{devPreview}</code> (Only shown in local dev when SMS gateway is unconfigured)
        </div>
      )}
      {error && (
        <p className="text-xs text-red-700 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
