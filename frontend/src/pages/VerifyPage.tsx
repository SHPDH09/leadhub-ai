import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { Disclaimer } from '../components/Header';

interface VerifyData {
  verified: boolean;
  farmerId?: string;
  name?: string;
  village?: string;
  district?: string;
  registeredSince?: string;
  disclaimer?: string;
}

export default function VerifyPage() {
  const { farmerId } = useParams();
  const [data, setData] = useState<VerifyData | null>(null);

  useEffect(() => {
    if (farmerId) {
      api.farmers.verify(farmerId).then((d) => setData(d as VerifyData)).catch(() => setData({ verified: false }));
    }
  }, [farmerId]);

  if (!data) {
    return <div className="min-h-screen flex items-center justify-center">🌾</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-sm w-full">
        {data.verified ? (
          <div className="bg-white rounded-3xl shadow-lg p-8 text-center">
            <div className="text-5xl mb-4">✅</div>
            <h1 className="text-xl font-bold text-green-700 mb-2">Verified Farmer</h1>
            <p className="text-gray-500 text-sm mb-6">सत्यापित किसान</p>

            <div className="space-y-3 text-left bg-gray-50 rounded-2xl p-5">
              <p><span className="text-gray-500">ID:</span> <span className="font-mono font-bold">{data.farmerId}</span></p>
              <p><span className="text-gray-500">Name:</span> {data.name}</p>
              <p><span className="text-gray-500">Village:</span> {data.village}</p>
              <p><span className="text-gray-500">District:</span> {data.district}</p>
              {data.registeredSince && (
                <p><span className="text-gray-500">Registered:</span> {new Date(data.registeredSince).toLocaleDateString('hi-IN')}</p>
              )}
            </div>

            <div className="mt-6">
              <Disclaimer />
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-lg p-8 text-center">
            <div className="text-5xl mb-4">❌</div>
            <h1 className="text-xl font-bold text-red-700">Not Found</h1>
            <p className="text-gray-500 mt-2">This Farmer ID could not be verified.</p>
          </div>
        )}
      </div>
    </div>
  );
}
