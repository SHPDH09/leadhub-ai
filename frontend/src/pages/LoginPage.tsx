import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Disclaimer } from '../components/Header';

export default function LoginPage() {
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'mobile' | 'otp'>('mobile');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [devOtp, setDevOtp] = useState('');

  const handleSendOtp = async () => {
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError('Valid 10-digit mobile number required');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.auth.sendOtp(mobile);
      if (res.devOtp) setDevOtp(res.devOtp);
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.auth.verifyOtp(mobile, otp);
      login(res.token, res.user);

      if (['ADMIN', 'SUPER_ADMIN'].includes(res.user.role)) {
        navigate('/admin');
      } else if (res.user.role === 'FARMER_MITRA') {
        navigate('/mitra');
      } else if (res.user.role === 'FPO_ADMIN') {
        navigate('/fpo');
      } else if (!res.user.hasProfile) {
        navigate('/register');
      } else {
        navigate('/home');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('invalidOtp'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">🌾</div>
          <h1 className="text-3xl font-bold text-primary-800">{t('appName')}</h1>
          <p className="text-gray-600 mt-2 text-base max-w-sm">{t('tagline')}</p>
        </div>

        <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-6">
          {step === 'mobile' ? (
            <>
              <Input
                label={t('mobile')}
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                maxLength={10}
              />
              <Button fullWidth onClick={handleSendOtp} disabled={loading || mobile.length !== 10}>
                {loading ? t('loading') : t('sendOtp')}
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-500 mb-4">
                OTP sent to +91 {mobile}
                {devOtp && <span className="block text-primary-600 font-mono mt-1">Dev OTP: {devOtp}</span>}
              </p>
              <Input
                label={t('enterOtp')}
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                maxLength={6}
              />
              <Button fullWidth onClick={handleVerifyOtp} disabled={loading || otp.length !== 6}>
                {loading ? t('loading') : t('verifyOtp')}
              </Button>
              <button
                onClick={() => { setStep('mobile'); setOtp(''); }}
                className="w-full mt-3 text-primary-600 text-sm"
              >
                {t('back')}
              </button>
            </>
          )}
          {error && <p className="text-red-600 text-sm mt-3 text-center">{error}</p>}
        </div>

        <div className="mt-6 max-w-sm w-full">
          <Disclaimer />
        </div>
      </div>
    </div>
  );
}
