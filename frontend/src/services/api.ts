const API_BASE = '/api';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new ApiError(res.status, err.error || err.message || 'Request failed');
  }

  return res.json();
}

export const api = {
  auth: {
    sendOtp: (mobile: string) =>
      request<{ message: string; devOtp?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ mobile }),
      }),
    verifyOtp: (mobile: string, otp: string) =>
      request<{ token: string; user: User }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ mobile, otp }),
      }),
    me: () => request<User>('/auth/me'),
  },
  farmers: {
    register: (data: Record<string, unknown>) =>
      request('/farmers/register', { method: 'POST', body: JSON.stringify(data) }),
    getProfile: () => request<FarmerProfile>('/farmers/profile'),
    updateProfile: (data: Record<string, unknown>) =>
      request('/farmers/profile', { method: 'PUT', body: JSON.stringify(data) }),
    getCard: () => request<FarmerCard>('/farmers/card'),
    getDashboard: () => request<DashboardData>('/farmers/dashboard'),
    verify: (farmerId: string) => request(`/farmers/verify/${farmerId}`),
    mitraRegister: (data: Record<string, unknown>) =>
      request('/farmers/mitra/register', { method: 'POST', body: JSON.stringify(data) }),
    mitraFarmers: () => request<FarmerProfile[]>('/farmers/mitra/farmers'),
  },
  benefits: {
    myMatches: (params?: Record<string, string>) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : '';
      return request<BenefitMatch[]>(`/benefits/my-matches${qs}`);
    },
    get: (id: string) => request<Benefit>(`/benefits/${id}`),
    list: (params?: Record<string, string>) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : '';
      return request<Benefit[]>(`/benefits${qs}`);
    },
    create: (data: Record<string, unknown>) =>
      request('/benefits', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Record<string, unknown>) =>
      request(`/benefits/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    publish: (id: string) => request(`/benefits/${id}/publish`, { method: 'POST' }),
    verify: (id: string) => request(`/benefits/${id}/verify`, { method: 'POST' }),
  },
  notifications: {
    list: (params?: Record<string, string>) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : '';
      return request<Notification[]>(`/notifications${qs}`);
    },
    unreadCount: () => request<{ count: number }>('/notifications/unread-count'),
    markRead: (id: string) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllRead: () => request('/notifications/read-all', { method: 'PATCH' }),
    getPreferences: () => request('/notifications/preferences'),
    updatePreferences: (data: Record<string, unknown>) =>
      request('/notifications/preferences', { method: 'PUT', body: JSON.stringify(data) }),
  },
  documents: {
    list: () => request<Document[]>('/documents'),
    upload: (formData: FormData) =>
      request('/documents/upload', { method: 'POST', body: formData }),
    delete: (id: string) => request(`/documents/${id}`, { method: 'DELETE' }),
  },
  locations: {
    states: () => request<State[]>('/locations/states'),
    districts: (stateId?: string) => {
      const qs = stateId ? `?stateId=${stateId}` : '';
      return request<District[]>(`/locations/districts${qs}`);
    },
    blocks: (districtId: string) => request<Block[]>(`/locations/blocks/${districtId}`),
    crops: () => request<Crop[]>('/locations/crops'),
    fpoDashboard: () => request('/locations/fpo/dashboard'),
  },
  admin: {
    dashboard: () => request<AdminDashboard>('/admin/dashboard'),
    farmers: (params?: Record<string, string>) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : '';
      return request(`/admin/farmers${qs}`);
    },
    auditLogs: () => request('/admin/audit-logs'),
    crops: () => request<Crop[]>('/admin/crops'),
    createCrop: (data: Record<string, unknown>) =>
      request('/admin/crops', { method: 'POST', body: JSON.stringify(data) }),
    mitras: () => request('/admin/mitras'),
    createMitra: (data: Record<string, unknown>) =>
      request('/admin/mitras', { method: 'POST', body: JSON.stringify(data) }),
    fpos: () => request('/admin/fpos'),
    createFpo: (data: Record<string, unknown>) =>
      request('/admin/fpos', { method: 'POST', body: JSON.stringify(data) }),
    broadcast: (data: Record<string, unknown>) =>
      request('/admin/notifications/broadcast', { method: 'POST', body: JSON.stringify(data) }),
    expireBenefits: () => request('/admin/expire-benefits', { method: 'POST' }),
  },
  assistant: {
    chat: (question: string, language: 'hi' | 'en' = 'hi') =>
      request<{ answer: string; disclaimer: string; disclaimerHi: string }>('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ question, language }),
      }),
  },
};

export interface User {
  id: string;
  mobile: string;
  role: string;
  hasProfile?: boolean;
  farmerProfile?: { id: string; farmerId: string; fullName: string; profileCompletion?: number };
  farmerMitra?: { id: string; name: string };
  fpoAdmin?: { id: string; name: string };
}

export interface FarmerProfile {
  id: string;
  farmerId: string;
  fullName: string;
  whatsappNumber?: string;
  gender?: string;
  age?: number;
  village: string;
  pincode?: string;
  totalLandArea?: number;
  landUnit?: string;
  landOwnership?: string;
  irrigationType?: string;
  farmingType?: string;
  profileCompletion: number;
  missingFields?: Array<{ field: string; fieldHi: string }>;
  district?: { id: string; name: string; nameHi: string };
  block?: { id: string; name: string; nameHi: string };
  crops?: Array<{ crop: Crop; isPrimary: boolean }>;
}

export interface FarmerCard {
  farmerId: string;
  fullName: string;
  village: string;
  district: string;
  photoUrl?: string;
  qrCode: string;
  verifyUrl: string;
}

export interface DashboardData {
  hasProfile: boolean;
  farmer?: {
    fullName: string;
    farmerId: string;
    village: string;
    district: string;
    profileCompletion: number;
    mainCrop?: string;
  };
  stats?: {
    relevantBenefits: number;
    newBenefits: number;
    upcomingDeadlines: number;
    unreadNotifications: number;
  };
}

export interface Benefit {
  id: string;
  name: string;
  nameHi?: string;
  description: string;
  descriptionHi?: string;
  category: string;
  benefitType: string;
  status: string;
  officialUrl?: string;
  applicationUrl?: string;
  sourceName: string;
  lastVerifiedAt: string;
  endDate?: string;
  requiredDocs: string[];
  relevance?: string;
  relevanceScore?: number;
  matchReasons?: string[];
  eligibilityChecks?: Array<{ label: string; labelHi: string; status: string }>;
}

export interface BenefitMatch extends Benefit {
  matchId: string;
  isViewed: boolean;
  isSaved: boolean;
}

export interface Notification {
  id: string;
  category: string;
  title: string;
  titleHi?: string;
  description: string;
  descriptionHi?: string;
  source?: string;
  actionUrl?: string;
  isRead: boolean;
  createdAt: string;
}

export interface Document {
  id: string;
  type: string;
  name: string;
  status: string;
  expiryDate?: string;
  createdAt: string;
  fileSize: number;
}

export interface State {
  id: string;
  name: string;
  nameHi: string;
  districts: District[];
}

export interface District {
  id: string;
  name: string;
  nameHi: string;
  code: string;
}

export interface Block {
  id: string;
  name: string;
  nameHi: string;
}

export interface Crop {
  id: string;
  name: string;
  nameHi: string;
}

export interface AdminDashboard {
  totalFarmers: number;
  activeFarmers: number;
  newRegistrations: number;
  totalBenefits: number;
  publishedBenefits: number;
  benefitMatches: number;
  notificationsSent: number;
  notificationOpenRate: number;
  farmersByDistrict: Array<{ district: string; count: number }>;
  farmersByCrop: Array<{ crop: string; count: number }>;
}
