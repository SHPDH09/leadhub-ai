import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { api, DashboardData } from '../services/api';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { DashboardCard } from '../components/Card';
import { Assistant } from '../components/Assistant';
import { Button } from '../components/Button';

export default function HomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [showAssistant, setShowAssistant] = useState(false);

  useEffect(() => {
    api.farmers.getDashboard().then((d) => {
      if (!d.hasProfile) {
        navigate('/register');
        return;
      }
      setData(d);
    }).catch(() => navigate('/register'));
  }, [navigate]);

  if (!data?.farmer) {
    return <div className="min-h-screen flex items-center justify-center">{t('loading')}</div>;
  }

  const { farmer, stats } = data;

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <Header />
      <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <div className="bg-primary-600 text-white rounded-2xl p-5">
          <h2 className="text-2xl font-bold">
            {t('namaste')}, {farmer.fullName.split(' ')[0]} Ji 👋
          </h2>
          <div className="mt-3 space-y-1 text-primary-100 text-sm">
            <p>🆔 {farmer.farmerId}</p>
            <p>📍 {farmer.village}, {farmer.district}</p>
            {farmer.mainCrop && <p>🌾 {farmer.mainCrop}</p>}
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-sm mb-1">
              <span>{t('profileCompletion')}</span>
              <span>{farmer.profileCompletion}%</span>
            </div>
            <div className="h-2 bg-primary-800 rounded-full">
              <div
                className="h-full bg-white rounded-full transition-all"
                style={{ width: `${farmer.profileCompletion}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid gap-3">
          <DashboardCard
            icon="🌾"
            title={t('benefitsForYou')}
            subtitle={stats ? t('benefitsCount', { count: stats.relevantBenefits }) : ''}
            count={stats?.newBenefits}
            onClick={() => navigate('/benefits')}
          />
          <DashboardCard
            icon="🔔"
            title={t('newUpdates')}
            count={stats?.unreadNotifications}
            onClick={() => navigate('/alerts')}
            color="bg-blue-50"
          />
          <DashboardCard
            icon="📅"
            title={t('deadlines')}
            subtitle={stats ? t('deadlinesCount', { count: stats.upcomingDeadlines }) : ''}
            onClick={() => navigate('/benefits?filter=deadline')}
            color="bg-amber-50"
          />
          <DashboardCard
            icon="🌦️"
            title={t('farmingAlerts')}
            onClick={() => navigate('/alerts?category=FARMING')}
            color="bg-sky-50"
          />
          <DashboardCard
            icon="💰"
            title={t('marketInfo')}
            onClick={() => navigate('/alerts?category=MARKET')}
            color="bg-emerald-50"
          />
          <DashboardCard
            icon="📄"
            title={t('documents')}
            onClick={() => navigate('/documents')}
            color="bg-purple-50"
          />
        </div>

        <Button variant="secondary" fullWidth onClick={() => navigate('/card')}>
          🪪 {t('myCard')}
        </Button>

        <button
          onClick={() => setShowAssistant(true)}
          className="fixed bottom-20 right-4 w-14 h-14 bg-primary-600 text-white rounded-full shadow-lg text-2xl flex items-center justify-center z-40"
        >
          🤖
        </button>
      </div>

      <BottomNav />
      {showAssistant && <Assistant onClose={() => setShowAssistant(false)} />}
    </div>
  );
}
