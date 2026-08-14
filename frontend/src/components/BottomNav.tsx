import { NavLink } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';

export function BottomNav() {
  const { t } = useLanguage();

  const links = [
    { to: '/home', icon: '🏠', label: t('home') },
    { to: '/benefits', icon: '🌾', label: t('benefits') },
    { to: '/alerts', icon: '🔔', label: t('alerts') },
    { to: '/documents', icon: '📄', label: t('documents') },
    { to: '/profile', icon: '👤', label: t('profile') },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 safe-bottom z-50">
      <div className="flex justify-around items-center h-16 max-w-lg mx-auto">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center flex-1 h-full text-xs transition-colors ${
                isActive ? 'text-primary-600 font-semibold' : 'text-gray-500'
              }`
            }
          >
            <span className="text-xl mb-0.5">{link.icon}</span>
            <span className="truncate max-w-[4rem]">{link.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
