import { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}

export function Card({ children, onClick, className = '' }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-5 ${onClick ? 'cursor-pointer hover:shadow-md active:scale-[0.98] transition-all' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

interface DashboardCardProps {
  icon: string;
  title: string;
  subtitle?: string;
  count?: number;
  onClick?: () => void;
  color?: string;
}

export function DashboardCard({ icon, title, subtitle, count, onClick, color = 'bg-primary-50' }: DashboardCardProps) {
  return (
    <Card onClick={onClick} className="flex items-start gap-4">
      <div className={`text-3xl p-3 rounded-xl ${color}`}>{icon}</div>
      <div className="flex-1 min-w-0">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
        {count !== undefined && count > 0 && (
          <span className="inline-block mt-2 px-3 py-1 bg-primary-600 text-white text-sm font-medium rounded-full">
            {count}
          </span>
        )}
      </div>
    </Card>
  );
}
