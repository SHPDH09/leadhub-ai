import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { api, Notification } from '../services/api';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

const categoryIcons: Record<string, string> = {
  IMPORTANT: '🔴',
  NEW_BENEFIT: '🟢',
  DEADLINE: '🟡',
  FARMING: '🌾',
  MARKET: '💰',
  DOCUMENTS: '📄',
  SYSTEM: '⚙️',
};

export default function AlertsPage() {
  const { t, language } = useLanguage();
  const [searchParams] = useSearchParams();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const category = searchParams.get('category') || '';

  const load = () => {
    const params: Record<string, string> = {};
    if (category) params.category = category;
    api.notifications.list(params)
      .then(setNotifications)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [category]);

  const markRead = async (id: string) => {
    await api.notifications.markRead(id);
    load();
  };

  const markAllRead = async () => {
    await api.notifications.markAllRead();
    load();
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <Header title={t('alerts')} />
      <div className="max-w-lg mx-auto px-4 py-4">
        {notifications.some((n) => !n.isRead) && (
          <Button variant="outline" size="sm" onClick={markAllRead} className="mb-4">
            {t('markRead')} (All)
          </Button>
        )}

        {loading ? (
          <p className="text-center py-8">{t('loading')}</p>
        ) : notifications.length === 0 ? (
          <p className="text-center py-8 text-gray-500">{t('noData')}</p>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <Card key={n.id} className={!n.isRead ? 'border-l-4 border-l-primary-500' : ''}>
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{categoryIcons[n.category] || '🔔'}</span>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">
                      {language === 'hi' && n.titleHi ? n.titleHi : n.title}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {language === 'hi' && n.descriptionHi ? n.descriptionHi : n.description}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-gray-400">
                        {new Date(n.createdAt).toLocaleDateString('hi-IN')}
                      </span>
                      {n.source && <span className="text-xs text-gray-400">{n.source}</span>}
                    </div>
                    {!n.isRead && (
                      <button
                        onClick={() => markRead(n.id)}
                        className="text-sm text-primary-600 mt-2 font-medium"
                      >
                        {t('markRead')}
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
