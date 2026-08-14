import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { api, FarmerProfile } from '../services/api';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

export default function ProfilePage() {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<FarmerProfile | null>(null);

  useEffect(() => {
    api.farmers.getProfile().then(setProfile).catch(() => navigate('/register'));
  }, [navigate]);

  if (!profile) return <div className="min-h-screen flex items-center justify-center">{t('loading')}</div>;

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <Header title={t('profile')} />
      <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
        <Card>
          <div className="text-center mb-4">
            <div className="w-20 h-20 bg-primary-100 rounded-full flex items-center justify-center text-4xl mx-auto mb-3">
              👤
            </div>
            <h2 className="text-xl font-bold">{profile.fullName}</h2>
            <p className="text-primary-600 font-mono">{profile.farmerId}</p>
          </div>

          <div className="mb-4">
            <div className="flex justify-between text-sm mb-1">
              <span>{t('profileCompletion')}</span>
              <span className="font-bold">{profile.profileCompletion}%</span>
            </div>
            <div className="h-3 bg-gray-200 rounded-full">
              <div
                className="h-full bg-primary-600 rounded-full"
                style={{ width: `${profile.profileCompletion}%` }}
              />
            </div>
          </div>

          {profile.missingFields && profile.missingFields.length > 0 && (
            <div className="bg-amber-50 rounded-xl p-3 mb-4">
              <p className="text-sm font-medium text-amber-800 mb-1">{t('missing')}:</p>
              {profile.missingFields.slice(0, 5).map((f, i) => (
                <p key={i} className="text-sm text-amber-700">• {f.fieldHi || f.field}</p>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="font-bold mb-3">📍 {t('district')}</h3>
          <div className="space-y-2 text-base">
            <p><span className="text-gray-500">{t('village')}:</span> {profile.village}</p>
            <p><span className="text-gray-500">{t('district')}:</span> {profile.district?.nameHi || profile.district?.name}</p>
            {profile.block && <p><span className="text-gray-500">{t('block')}:</span> {profile.block.nameHi || profile.block.name}</p>}
            {profile.totalLandArea && (
              <p><span className="text-gray-500">{t('landArea')}:</span> {profile.totalLandArea} {profile.landUnit}</p>
            )}
            {profile.crops && profile.crops.length > 0 && (
              <p><span className="text-gray-500">{t('mainCrops')}:</span> {profile.crops.filter(c => c.isPrimary).map(c => c.crop.nameHi || c.crop.name).join(', ')}</p>
            )}
            {profile.farmingType && (
              <p><span className="text-gray-500">{t('farmingType')}:</span> {profile.farmingType}</p>
            )}
          </div>
        </Card>

        <Button fullWidth onClick={() => navigate('/card')}>🪪 {t('myCard')}</Button>
        <Button variant="outline" fullWidth onClick={logout}>{t('logout')}</Button>
      </div>
      <BottomNav />
    </div>
  );
}
