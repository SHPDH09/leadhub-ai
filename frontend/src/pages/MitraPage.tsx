import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { api, FarmerProfile } from '../services/api';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

export default function MitraPage() {
  const { t } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [farmers, setFarmers] = useState<FarmerProfile[]>([]);
  const [tab, setTab] = useState<'farmers' | 'register'>('farmers');

  useEffect(() => {
    api.farmers.mitraFarmers().then(setFarmers);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title={`🤝 ${t('mitra')}`} />
      <div className="max-w-lg mx-auto px-4 py-4">
        <div className="bg-primary-50 rounded-2xl p-4 mb-4">
          <h2 className="font-bold">{user?.farmerMitra?.name || 'Farmer Mitra'}</h2>
          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
            <div>
              <div className="text-2xl font-bold text-primary-700">{farmers.length}</div>
              <div className="text-xs text-gray-500">{t('assignedFarmers')}</div>
            </div>
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setTab('farmers')}
            className={`flex-1 py-2 rounded-xl text-sm font-medium ${tab === 'farmers' ? 'bg-primary-600 text-white' : 'bg-white'}`}
          >
            {t('assignedFarmers')}
          </button>
          <button
            onClick={() => navigate('/mitra/register')}
            className="flex-1 py-2 rounded-xl text-sm font-medium bg-white text-primary-600"
          >
            + {t('registerFarmer')}
          </button>
        </div>

        {farmers.length === 0 ? (
          <Card>
            <p className="text-center text-gray-500 py-4">{t('noData')}</p>
            <Button fullWidth onClick={() => navigate('/mitra/register')}>
              {t('registerFarmer')}
            </Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {farmers.map((f) => (
              <Card key={f.id}>
                <h3 className="font-bold">{f.fullName}</h3>
                <p className="text-sm text-gray-500">{f.farmerId}</p>
                <p className="text-sm">{f.village}, {f.district?.nameHi || f.district?.name}</p>
                <div className="flex items-center gap-2 mt-2">
                  <div className="flex-1 h-2 bg-gray-200 rounded-full">
                    <div className="h-full bg-primary-600 rounded-full" style={{ width: `${f.profileCompletion}%` }} />
                  </div>
                  <span className="text-xs">{f.profileCompletion}%</span>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Button variant="outline" fullWidth onClick={logout} className="mt-6">
          {t('logout')}
        </Button>
      </div>
    </div>
  );
}
