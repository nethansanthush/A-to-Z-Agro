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
  const [expiresInMinutes, setExpiresInMinutes] = useState(10);

  async function handleRequestOtp() {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        phone: string;
        expiresInMinutes: number;
        smsProviderConfigured: boolean;
        devTestingMode?: boolean;
        devOtpPreview?: string;
      }>('/api/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone, purpose, profileId }),
      });

      const ttl = res.expiresInMinutes || 10;
      setExpiresInMinutes(ttl);
      setStep('sent');
      setInfo('');
      setDevPreview('');

      if (res.smsProviderConfigured) {
        setInfo(`A 6-digit verification code has been sent via SMS to ${res.phone}. Valid for ${ttl} minutes.`);
      } else if (res.devOtpPreview) {
        setDevPreview(res.devOtpPreview);
      } else {
        setInfo(
          `OTP generated (valid for ${ttl} minutes). No SMS provider is configured and on-screen OTP preview is disabled.`
        );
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
      setDevPreview('');
      setInfo('');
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
      {step === 'sent' && devPreview && (
        <div
          data-testid="dev-otp-preview"
          className="rounded-xl bg-amber-50 border border-amber-300 text-amber-950 px-3.5 py-3 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide bg-amber-200/80 text-amber-950">
              Development / Testing OTP
            </span>
            <span className="text-xs font-medium text-amber-900">
              Valid for {expiresInMinutes} minutes
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="text-sm font-medium text-amber-950">Development OTP:</span>
            <code className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-mono text-base font-bold tracking-[0.2em] text-[#143d27] select-all">
              {devPreview}
            </code>
          </div>
          <p className="text-[11px] text-amber-800">
            SMS gateway is not configured — no real SMS was sent. Enter this code above and click Verify Code. Automatically disabled when SMS_PROVIDER is configured.
          </p>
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
