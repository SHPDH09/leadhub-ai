import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { api, Document } from '../services/api';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Select } from '../components/Input';

const docTypes = [
  { value: 'AADHAAR', label: 'aadhaar' },
  { value: 'LAND_DOCUMENT', label: 'landDocument' },
  { value: 'INCOME_CERTIFICATE', label: 'incomeCertificate' },
  { value: 'CASTE_CERTIFICATE', label: 'casteCertificate' },
  { value: 'BANK_DOCUMENT', label: 'bankDocument' },
  { value: 'FARMER_CERTIFICATE', label: 'farmerCertificate' },
  { value: 'OTHER', label: 'otherDoc' },
];

const statusColors: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  VERIFIED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  EXPIRED: 'bg-gray-100 text-gray-800',
};

export default function DocumentsPage() {
  const { t } = useLanguage();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [showUpload, setShowUpload] = useState(false);
  const [docType, setDocType] = useState('AADHAAR');
  const [docName, setDocName] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => api.documents.list().then(setDocuments);

  useEffect(() => { load(); }, []);

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', docType);
    formData.append('name', docName || file.name);

    try {
      await api.documents.upload(formData);
      setShowUpload(false);
      setDocName('');
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <Header title={t('documents')} />
      <div className="max-w-lg mx-auto px-4 py-4">
        <Button fullWidth onClick={() => setShowUpload(!showUpload)} className="mb-4">
          📤 {t('uploadDocument')}
        </Button>

        {showUpload && (
          <Card className="mb-4">
            <Select
              label={t('documentType')}
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              options={docTypes.map((d) => ({ value: d.value, label: t(d.label) }))}
            />
            <input
              type="text"
              placeholder={t('title')}
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl mb-3 text-lg"
            />
            <input ref={fileRef} type="file" accept="image/*,.pdf" className="mb-3 w-full" />
            <Button fullWidth onClick={handleUpload} disabled={uploading}>
              {uploading ? t('loading') : t('uploadDocument')}
            </Button>
          </Card>
        )}

        {documents.length === 0 ? (
          <p className="text-center py-8 text-gray-500">{t('noData')}</p>
        ) : (
          <div className="space-y-3">
            {documents.map((doc) => (
              <Card key={doc.id}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">📄 {doc.name}</h3>
                    <p className="text-sm text-gray-500">{doc.type.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(doc.createdAt).toLocaleDateString('hi-IN')}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[doc.status]}`}>
                    {t(doc.status.toLowerCase())}
                  </span>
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
