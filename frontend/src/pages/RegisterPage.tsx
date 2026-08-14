import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { api } from '../services/api';
import { Button } from '../components/Button';
import { Input, Select } from '../components/Input';
import { Header } from '../components/Header';
import type { District, Block, Crop } from '../services/api';

export default function RegisterPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [districts, setDistricts] = useState<District[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);

  const [form, setForm] = useState({
    fullName: '',
    whatsappNumber: '',
    gender: '',
    age: '',
    districtId: '',
    blockId: '',
    village: '',
    pincode: '',
    totalLandArea: '',
    landUnit: 'ACRE',
    landOwnership: '',
    irrigationType: '',
    farmingType: '',
    mainCropIds: [] as string[],
    secondaryCropIds: [] as string[],
    cattleCount: '',
    buffaloCount: '',
    hasTractor: false,
    isOrganic: false,
    fpoMember: false,
  });

  useEffect(() => {
    api.locations.states().then((states) => {
      if (states[0]) setDistricts(states[0].districts);
    });
    api.locations.crops().then(setCrops);
  }, []);

  useEffect(() => {
    if (form.districtId) {
      api.locations.blocks(form.districtId).then(setBlocks);
    }
  }, [form.districtId]);

  const update = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));

  const toggleCrop = (cropId: string, isPrimary: boolean) => {
    const key = isPrimary ? 'mainCropIds' : 'secondaryCropIds';
    setForm((f) => {
      const current = f[key];
      return {
        ...f,
        [key]: current.includes(cropId)
          ? current.filter((id) => id !== cropId)
          : [...current, cropId],
      };
    });
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const payload = {
        ...form,
        age: form.age ? parseInt(form.age) : undefined,
        totalLandArea: form.totalLandArea ? parseFloat(form.totalLandArea) : undefined,
        cattleCount: form.cattleCount ? parseInt(form.cattleCount) : undefined,
        buffaloCount: form.buffaloCount ? parseInt(form.buffaloCount) : undefined,
        gender: form.gender || undefined,
        landOwnership: form.landOwnership || undefined,
        irrigationType: form.irrigationType || undefined,
        farmingType: form.farmingType || undefined,
        blockId: form.blockId || undefined,
      };
      await api.farmers.register(payload);
      navigate('/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      <Header title={t('register')} />
      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="flex gap-2 mb-6">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`flex-1 h-2 rounded-full ${step >= s ? 'bg-primary-600' : 'bg-gray-200'}`}
            />
          ))}
        </div>

        {step === 1 && (
          <div>
            <h2 className="text-xl font-bold mb-4">👤 {t('fullName')}</h2>
            <Input label={t('fullName')} value={form.fullName} onChange={(e) => update('fullName', e.target.value)} required />
            <Input label={t('whatsapp')} type="tel" value={form.whatsappNumber} onChange={(e) => update('whatsappNumber', e.target.value)} />
            <Select label={t('gender')} value={form.gender} onChange={(e) => update('gender', e.target.value)}
              options={[{ value: 'MALE', label: t('male') }, { value: 'FEMALE', label: t('female') }, { value: 'OTHER', label: t('other') }]} />
            <Input label={t('age')} type="number" value={form.age} onChange={(e) => update('age', e.target.value)} />
            <Select label={t('district')} value={form.districtId} onChange={(e) => update('districtId', e.target.value)}
              options={districts.map((d) => ({ value: d.id, label: d.nameHi || d.name }))} />
            <Select label={t('block')} value={form.blockId} onChange={(e) => update('blockId', e.target.value)}
              options={blocks.map((b) => ({ value: b.id, label: b.nameHi || b.name }))} />
            <Input label={t('village')} value={form.village} onChange={(e) => update('village', e.target.value)} required />
            <Input label={t('pincode')} value={form.pincode} onChange={(e) => update('pincode', e.target.value)} maxLength={6} />
            <Button fullWidth onClick={() => setStep(2)} disabled={!form.fullName || !form.village || !form.districtId}>
              {t('next')}
            </Button>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-xl font-bold mb-4">🌾 {t('farmingType')}</h2>
            <Input label={t('landArea')} type="number" value={form.totalLandArea} onChange={(e) => update('totalLandArea', e.target.value)} />
            <Select label={t('landUnit')} value={form.landUnit} onChange={(e) => update('landUnit', e.target.value)}
              options={[{ value: 'ACRE', label: t('acre') }, { value: 'DECIMAL', label: t('decimal') }, { value: 'HECTARE', label: t('hectare') }]} />
            <Select label={t('landOwnership')} value={form.landOwnership} onChange={(e) => update('landOwnership', e.target.value)}
              options={[{ value: 'OWN', label: t('own') }, { value: 'LEASED', label: t('leased') }, { value: 'FAMILY_LAND', label: t('familyLand') }]} />
            <Select label={t('irrigation')} value={form.irrigationType} onChange={(e) => update('irrigationType', e.target.value)}
              options={[{ value: 'BOREWELL', label: t('borewell') }, { value: 'CANAL', label: t('canal') }, { value: 'RAINFED', label: t('rainfed') }, { value: 'POND', label: t('pond') }]} />
            <Select label={t('farmingType')} value={form.farmingType} onChange={(e) => update('farmingType', e.target.value)}
              options={[{ value: 'AGRICULTURE', label: t('agriculture') }, { value: 'HORTICULTURE', label: t('horticulture') }, { value: 'DAIRY', label: t('dairy') }, { value: 'LIVESTOCK', label: t('livestock') }, { value: 'MIXED_FARMING', label: t('mixedFarming') }]} />

            <p className="font-medium mb-2">{t('mainCrops')}</p>
            <div className="flex flex-wrap gap-2 mb-4">
              {crops.map((c) => (
                <button key={c.id} type="button"
                  onClick={() => toggleCrop(c.id, true)}
                  className={`px-4 py-2 rounded-full text-sm border-2 ${form.mainCropIds.includes(c.id) ? 'bg-primary-600 text-white border-primary-600' : 'border-gray-200'}`}>
                  {c.nameHi || c.name}
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(1)}>{t('back')}</Button>
              <Button fullWidth onClick={() => setStep(3)}>{t('next')}</Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-xl font-bold mb-4">📋 {t('optional')}</h2>
            <Input label={t('cattle')} type="number" value={form.cattleCount} onChange={(e) => update('cattleCount', e.target.value)} />
            <Input label={t('buffalo')} type="number" value={form.buffaloCount} onChange={(e) => update('buffaloCount', e.target.value)} />
            <label className="flex items-center gap-3 mb-3 text-lg">
              <input type="checkbox" checked={form.hasTractor} onChange={(e) => update('hasTractor', e.target.checked)} className="w-5 h-5" />
              {t('tractor')}
            </label>
            <label className="flex items-center gap-3 mb-3 text-lg">
              <input type="checkbox" checked={form.isOrganic} onChange={(e) => update('isOrganic', e.target.checked)} className="w-5 h-5" />
              {t('organic')}
            </label>
            <label className="flex items-center gap-3 mb-6 text-lg">
              <input type="checkbox" checked={form.fpoMember} onChange={(e) => update('fpoMember', e.target.checked)} className="w-5 h-5" />
              {t('fpoMember')}
            </label>

            {error && <p className="text-red-600 mb-3">{error}</p>}

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>{t('back')}</Button>
              <Button fullWidth onClick={handleSubmit} disabled={loading}>
                {loading ? t('loading') : t('submit')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
