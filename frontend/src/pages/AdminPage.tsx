import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { api, AdminDashboard, Benefit } from '../services/api';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input, TextArea, Select } from '../components/Input';

type Tab = 'dashboard' | 'benefits' | 'farmers' | 'create';

export default function AdminPage() {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [benefits, setBenefits] = useState<Benefit[]>([]);
  const [farmers, setFarmers] = useState<unknown[]>([]);
  const [publishResult, setPublishResult] = useState<string>('');

  const [newBenefit, setNewBenefit] = useState({
    name: '', nameHi: '', description: '', descriptionHi: '',
    category: 'AGRICULTURE', sourceName: '', officialUrl: '', applicationUrl: '',
    districtCodes: '', cropNames: '', endDate: '',
  });

  useEffect(() => {
    if (tab === 'dashboard') api.admin.dashboard().then(setDashboard);
    if (tab === 'benefits') api.benefits.list({ status: 'PUBLISHED' }).then(setBenefits);
    if (tab === 'farmers') api.admin.farmers().then((r) => setFarmers((r as { farmers: unknown[] }).farmers));
  }, [tab]);

  const handleCreate = async () => {
    try {
      const benefit = await api.benefits.create({
        ...newBenefit,
        status: 'VERIFIED',
        stateCode: 'BR',
        districtCodes: newBenefit.districtCodes ? newBenefit.districtCodes.split(',').map((s) => s.trim()) : [],
        cropNames: newBenefit.cropNames ? newBenefit.cropNames.split(',').map((s) => s.trim()) : [],
        endDate: newBenefit.endDate || undefined,
        lastVerifiedAt: new Date().toISOString(),
      }) as { id: string };
      const result = await api.benefits.publish(benefit.id) as { matchingFarmers: number };
      setPublishResult(`Published! ${result.matchingFarmers} matching farmers notified.`);
      setTab('benefits');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed');
    }
  };

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'dashboard', label: t('dashboard') },
    { key: 'benefits', label: t('schemes') },
    { key: 'farmers', label: t('farmers') },
    { key: 'create', label: t('createBenefit') },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title={`⚙️ ${t('admin')}`} />
      <div className="max-w-4xl mx-auto px-4 py-4">
        <div className="flex gap-2 overflow-x-auto mb-4 pb-2">
          {tabs.map((tb) => (
            <button
              key={tb.key}
              onClick={() => setTab(tb.key)}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap ${
                tab === tb.key ? 'bg-primary-600 text-white' : 'bg-white text-gray-600'
              }`}
            >
              {tb.label}
            </button>
          ))}
          <button onClick={logout} className="px-4 py-2 rounded-xl text-sm text-red-600 ml-auto">
            {t('logout')}
          </button>
        </div>

        {tab === 'dashboard' && dashboard && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              { label: t('totalFarmers'), value: dashboard.totalFarmers, icon: '👨‍🌾' },
              { label: t('activeFarmers'), value: dashboard.activeFarmers, icon: '✅' },
              { label: t('newRegistrations'), value: dashboard.newRegistrations, icon: '📝' },
              { label: t('schemes'), value: dashboard.publishedBenefits, icon: '🌾' },
              { label: 'Matches', value: dashboard.benefitMatches, icon: '🔗' },
              { label: t('notifications'), value: dashboard.notificationsSent, icon: '🔔' },
            ].map((stat) => (
              <Card key={stat.label}>
                <div className="text-2xl mb-1">{stat.icon}</div>
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-sm text-gray-500">{stat.label}</div>
              </Card>
            ))}

            <Card className="col-span-2 md:col-span-3">
              <h3 className="font-bold mb-3">Farmers by District</h3>
              {dashboard.farmersByDistrict.map((d) => (
                <div key={d.district} className="flex justify-between py-1">
                  <span>{d.district}</span>
                  <span className="font-bold">{d.count}</span>
                </div>
              ))}
            </Card>
          </div>
        )}

        {tab === 'benefits' && (
          <div className="space-y-3">
            {benefits.map((b) => (
              <Card key={b.id}>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold">{b.nameHi || b.name}</h3>
                    <p className="text-sm text-gray-500">{b.category} • {b.status}</p>
                    <p className="text-xs text-gray-400 mt-1">{b.sourceName}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs ${
                    b.status === 'PUBLISHED' ? 'bg-green-100 text-green-800' : 'bg-gray-100'
                  }`}>{b.status}</span>
                </div>
              </Card>
            ))}
          </div>
        )}

        {tab === 'farmers' && (
          <div className="space-y-3">
            {(farmers as Array<{ id: string; farmerId: string; fullName: string; village: string; district: { name: string }; profileCompletion: number }>).map((f) => (
              <Card key={f.id}>
                <h3 className="font-bold">{f.fullName}</h3>
                <p className="text-sm text-gray-500">{f.farmerId} • {f.village}, {f.district?.name}</p>
                <p className="text-xs text-primary-600">{f.profileCompletion}% complete</p>
              </Card>
            ))}
          </div>
        )}

        {tab === 'create' && (
          <Card>
            <h3 className="font-bold text-lg mb-4">{t('createBenefit')}</h3>
            {publishResult && <p className="text-green-600 mb-4">{publishResult}</p>}
            <Input label="Name (EN)" value={newBenefit.name} onChange={(e) => setNewBenefit({ ...newBenefit, name: e.target.value })} />
            <Input label="Name (HI)" value={newBenefit.nameHi} onChange={(e) => setNewBenefit({ ...newBenefit, nameHi: e.target.value })} />
            <TextArea label={t('description')} value={newBenefit.description} onChange={(e) => setNewBenefit({ ...newBenefit, description: e.target.value })} />
            <TextArea label="Description (HI)" value={newBenefit.descriptionHi} onChange={(e) => setNewBenefit({ ...newBenefit, descriptionHi: e.target.value })} />
            <Select label={t('category')} value={newBenefit.category} onChange={(e) => setNewBenefit({ ...newBenefit, category: e.target.value })}
              options={['AGRICULTURE', 'HORTICULTURE', 'DAIRY', 'IRRIGATION', 'INSURANCE', 'LOANS', 'TRAINING', 'SUBSIDY', 'SEEDS', 'MARKET'].map(c => ({ value: c, label: c }))} />
            <Input label="Source Name" value={newBenefit.sourceName} onChange={(e) => setNewBenefit({ ...newBenefit, sourceName: e.target.value })} />
            <Input label="District Codes (comma)" value={newBenefit.districtCodes} onChange={(e) => setNewBenefit({ ...newBenefit, districtCodes: e.target.value })} placeholder="MUZ,VAI" />
            <Input label="Crop Names (comma)" value={newBenefit.cropNames} onChange={(e) => setNewBenefit({ ...newBenefit, cropNames: e.target.value })} placeholder="Litchi,Vegetables" />
            <Input label={t('endDate')} type="date" value={newBenefit.endDate} onChange={(e) => setNewBenefit({ ...newBenefit, endDate: e.target.value })} />
            <Input label={t('officialUrl')} value={newBenefit.officialUrl} onChange={(e) => setNewBenefit({ ...newBenefit, officialUrl: e.target.value })} />
            <Input label="Application URL" value={newBenefit.applicationUrl} onChange={(e) => setNewBenefit({ ...newBenefit, applicationUrl: e.target.value })} />
            <Button fullWidth onClick={handleCreate}>{t('publish')}</Button>
          </Card>
        )}
      </div>
    </div>
  );
}
