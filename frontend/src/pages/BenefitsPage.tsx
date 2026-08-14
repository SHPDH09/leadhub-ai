import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { api, BenefitMatch } from '../services/api';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { Card } from '../components/Card';
import { Input } from '../components/Input';

export default function BenefitsPage() {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [benefits, setBenefits] = useState<BenefitMatch[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    api.benefits.myMatches(params)
      .then(setBenefits)
      .finally(() => setLoading(false));
  }, [search]);

  const relevanceBadge = (relevance?: string) => {
    if (relevance === 'HIGH') return '🔥 ' + t('highlyRelevant');
    if (relevance === 'MEDIUM') return '✅ Medium';
    return '';
  };

  const statusIcon = (status: string) => {
    if (status === 'pass') return '✅';
    if (status === 'warning') return '⚠️';
    if (status === 'fail') return '❌';
    return '❓';
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <Header title={t('benefits')} />
      <div className="max-w-lg mx-auto px-4 py-4">
        <Input
          placeholder={`🔍 ${t('search')}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {loading ? (
          <p className="text-center py-8">{t('loading')}</p>
        ) : benefits.length === 0 ? (
          <p className="text-center py-8 text-gray-500">{t('noData')}</p>
        ) : (
          <div className="space-y-4">
            {benefits.map((b) => (
              <Card key={b.id} onClick={() => navigate(`/benefits/${b.id}`)}>
                {b.relevance === 'HIGH' && (
                  <span className="inline-block px-3 py-1 bg-orange-100 text-orange-800 text-sm font-medium rounded-full mb-2">
                    {relevanceBadge(b.relevance)}
                  </span>
                )}
                <h3 className="text-lg font-bold text-gray-900">
                  {language === 'hi' && b.nameHi ? b.nameHi : b.name}
                </h3>
                <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                  {language === 'hi' && b.descriptionHi ? b.descriptionHi : b.description}
                </p>

                {b.matchReasons && b.matchReasons.length > 0 && (
                  <div className="mt-3 p-3 bg-primary-50 rounded-xl">
                    <p className="text-sm font-medium text-primary-800">{t('whyRelevant')}:</p>
                    {b.matchReasons.map((r, i) => (
                      <p key={i} className="text-sm text-primary-700">• {r}</p>
                    ))}
                  </div>
                )}

                {b.eligibilityChecks && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(b.eligibilityChecks as Array<{ labelHi: string; label: string; status: string }>).slice(0, 4).map((c, i) => (
                      <span key={i} className="text-xs bg-gray-100 px-2 py-1 rounded-full">
                        {statusIcon(c.status)} {language === 'hi' ? c.labelHi : c.label}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-xs text-gray-400 mt-3">
                  {t('verifiedOn')}: {new Date(b.lastVerifiedAt).toLocaleDateString('hi-IN')}
                </p>
              </Card>
            ))}
          </div>
        )}

        <p className="text-xs text-gray-400 text-center mt-6 px-4">
          {t('mayBeEligible')}
        </p>
      </div>
      <BottomNav />
    </div>
  );
}
