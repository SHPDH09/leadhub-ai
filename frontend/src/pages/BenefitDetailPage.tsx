import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { api, Benefit } from '../services/api';
import { Header } from '../components/Header';
import { Button } from '../components/Button';
import { Disclaimer } from '../components/Header';

export default function BenefitDetailPage() {
  const { id } = useParams();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [benefit, setBenefit] = useState<Benefit | null>(null);

  useEffect(() => {
    if (id) api.benefits.get(id).then(setBenefit);
  }, [id]);

  if (!benefit) return <div className="min-h-screen flex items-center justify-center">{t('loading')}</div>;

  const statusIcon = (status: string) => {
    if (status === 'pass') return '✅';
    if (status === 'warning') return '⚠️';
    return '❓';
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      <Header title={language === 'hi' && benefit.nameHi ? benefit.nameHi : benefit.name} />
      <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <div className="bg-white rounded-2xl p-5 shadow-sm">
          <span className="inline-block px-3 py-1 bg-primary-100 text-primary-800 text-sm rounded-full mb-3">
            {benefit.category}
          </span>
          <p className="text-base text-gray-700 leading-relaxed">
            {language === 'hi' && benefit.descriptionHi ? benefit.descriptionHi : benefit.description}
          </p>
        </div>

        {benefit.matchReasons && benefit.matchReasons.length > 0 && (
          <div className="bg-orange-50 rounded-2xl p-5">
            <h3 className="font-bold text-orange-800 mb-2">🔥 {t('whyRelevant')}</h3>
            {benefit.matchReasons.map((r, i) => (
              <p key={i} className="text-sm text-orange-700">• {r}</p>
            ))}
          </div>
        )}

        {benefit.eligibilityChecks && (
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold mb-3">{t('eligibility')}</h3>
            {(benefit.eligibilityChecks as Array<{ label: string; labelHi: string; status: string }>).map((c, i) => (
              <div key={i} className="flex items-center gap-2 py-2 border-b border-gray-100 last:border-0">
                <span>{statusIcon(c.status)}</span>
                <span>{language === 'hi' ? c.labelHi : c.label}</span>
              </div>
            ))}
            <p className="text-sm text-amber-700 mt-3">{t('mayBeEligible')}</p>
          </div>
        )}

        {benefit.requiredDocs.length > 0 && (
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold mb-2">📄 {t('requiredDocs')}</h3>
            <ul className="list-disc list-inside text-gray-700">
              {benefit.requiredDocs.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          </div>
        )}

        <div className="bg-white rounded-2xl p-5 shadow-sm space-y-2 text-sm">
          <p><strong>{t('source')}:</strong> {benefit.sourceName}</p>
          <p><strong>{t('verifiedOn')}:</strong> {new Date(benefit.lastVerifiedAt).toLocaleDateString('hi-IN')}</p>
          {benefit.endDate && (
            <p><strong>{t('endDate')}:</strong> {new Date(benefit.endDate).toLocaleDateString('hi-IN')}</p>
          )}
        </div>

        <Disclaimer />

        <div className="flex gap-3">
          <Button variant="outline" fullWidth onClick={() => navigate(-1)}>{t('back')}</Button>
          {benefit.applicationUrl && (
            <Button fullWidth onClick={() => window.open(benefit.applicationUrl, '_blank')}>
              {t('apply')} ↗
            </Button>
          )}
          {benefit.officialUrl && !benefit.applicationUrl && (
            <Button fullWidth onClick={() => window.open(benefit.officialUrl, '_blank')}>
              {t('officialUrl')} ↗
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
