import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { api, FarmerCard } from '../services/api';
import { Header, Disclaimer } from '../components/Header';
import { Button } from '../components/Button';

export default function CardPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [card, setCard] = useState<FarmerCard | null>(null);

  useEffect(() => {
    api.farmers.getCard().then(setCard).catch(() => navigate('/register'));
  }, [navigate]);

  if (!card) return <div className="min-h-screen flex items-center justify-center">{t('loading')}</div>;

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      <Header title={t('myCard')} />
      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="bg-gradient-to-br from-primary-600 to-primary-800 rounded-3xl p-6 text-white shadow-xl">
          <div className="text-center mb-4">
            <p className="text-primary-200 text-sm">🌾 Farmer Benefit Card</p>
            <p className="text-primary-200 text-xs">{t('notGovtCard')}</p>
          </div>

          <div className="flex items-center gap-4 mb-6">
            <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center text-4xl">
              {card.photoUrl ? (
                <img src={card.photoUrl} alt="" className="w-full h-full rounded-full object-cover" />
              ) : (
                '👤'
              )}
            </div>
            <div>
              <h2 className="text-2xl font-bold">{card.fullName}</h2>
              <p className="font-mono text-primary-200">{card.farmerId}</p>
              <p className="text-sm text-primary-100 mt-1">
                📍 {card.village}, {card.district}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 flex justify-center">
            <img src={card.qrCode} alt="QR Code" className="w-40 h-40" />
          </div>
          <p className="text-center text-xs text-primary-200 mt-2">{t('scanQr')}</p>
        </div>

        <div className="mt-4">
          <Disclaimer />
        </div>

        <Button variant="outline" fullWidth onClick={() => navigate(-1)} className="mt-4">
          {t('back')}
        </Button>
      </div>
    </div>
  );
}
