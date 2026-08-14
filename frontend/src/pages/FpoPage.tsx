import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { api } from '../services/api';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

interface FpoDashboard {
  fpo: { id: string; name: string; nameHi?: string };
  stats: { totalMembers: number; activeMembers: number };
  cropDistribution: Record<string, number>;
  members: Array<{
    id: string;
    farmerId: string;
    fullName: string;
    village: string;
    profileCompletion: number;
    mainCrop?: string;
  }>;
}

export default function FpoPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [data, setData] = useState<FpoDashboard | null>(null);

  useEffect(() => {
    api.locations.fpoDashboard().then((d) => setData(d as FpoDashboard)).catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title={t('fpo')} />
        <div className="max-w-lg mx-auto px-4 py-8 text-center">
          <p className="text-gray-500">FPO not configured for this account.</p>
          <Button onClick={() => navigate('/login')} className="mt-4">{t('login')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      <Header title={`🏢 ${data.fpo.nameHi || data.fpo.name}`} />
      <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <div className="text-2xl font-bold">{data.stats.totalMembers}</div>
            <div className="text-sm text-gray-500">{t('members')}</div>
          </Card>
          <Card>
            <div className="text-2xl font-bold">{data.stats.activeMembers}</div>
            <div className="text-sm text-gray-500">{t('activeFarmers')}</div>
          </Card>
        </div>

        {Object.keys(data.cropDistribution).length > 0 && (
          <Card>
            <h3 className="font-bold mb-3">🌾 {t('cropDistribution')}</h3>
            {Object.entries(data.cropDistribution).map(([crop, count]) => (
              <div key={crop} className="flex justify-between py-1">
                <span>{crop}</span>
                <span className="font-bold">{count}</span>
              </div>
            ))}
          </Card>
        )}

        <Card>
          <h3 className="font-bold mb-3">👨‍🌾 {t('members')}</h3>
          <div className="space-y-3">
            {data.members.map((m) => (
              <div key={m.id} className="border-b border-gray-100 pb-2 last:border-0">
                <p className="font-medium">{m.fullName}</p>
                <p className="text-sm text-gray-500">{m.farmerId} • {m.village}</p>
                {m.mainCrop && <p className="text-xs text-primary-600">🌾 {m.mainCrop}</p>}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
