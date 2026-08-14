import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';

export function Header({ title, showLang = true }: { title?: string; showLang?: boolean }) {
  const { t, language, setLanguage } = useLanguage();
  const { logout } = useAuth();

  return (
    <header className="bg-primary-600 text-white px-4 py-4 sticky top-0 z-40">
      <div className="max-w-lg mx-auto flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{title || t('appName')}</h1>
        </div>
        <div className="flex items-center gap-2">
          {showLang && (
            <button
              onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')}
              className="px-3 py-1.5 bg-white/20 rounded-lg text-sm font-medium"
            >
              {language === 'hi' ? 'EN' : 'हि'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Disclaimer() {
  const { t } = useLanguage();
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 text-center">
      ⚠️ {t('disclaimer')}
    </div>
  );
}
