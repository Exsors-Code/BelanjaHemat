'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Ingredient } from '@/types/database';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { TrendingUp } from 'lucide-react';

interface Props {
  marketId: number | '';
  marketName: string;
  ingredients: Ingredient[];
}

interface HistoryRow {
  price: number;
  recorded_at: string;
  source: string;
}

export default function PriceTrendChart({ marketId, marketName, ingredients }: Props) {
  const [selectedIngId, setSelectedIngId] = useState<number | ''>('');
  const [data, setData] = useState<{ date: string; price: number; source: string }[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ingredients.length > 0 && !selectedIngId) {
      setSelectedIngId(ingredients[0].id);
    }
  }, [ingredients, selectedIngId]);

  useEffect(() => {
    if (!marketId || !selectedIngId) return;

    async function fetchTrend() {
      setLoading(true);
      const { data: rows } = await supabase
        .from('price_history')
        .select('price, recorded_at, source')
        .eq('market_id', Number(marketId))
        .eq('ingredient_id', Number(selectedIngId))
        .order('recorded_at', { ascending: true })
        .limit(20);

      if (rows) {
        setData(
          rows.map((r: HistoryRow) => ({
            date: new Date(r.recorded_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
            }),
            price: r.price,
            source: r.source === 'official' ? 'Siskaperbapo' : 'Warga',
          }))
        );
      }
      setLoading(false);
    }

    fetchTrend();
  }, [marketId, selectedIngId]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-base text-slate-900">
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          Tren Harga ({marketName || 'Pasar'})
        </h2>
        <select
          value={selectedIngId}
          onChange={(e) => setSelectedIngId(Number(e.target.value))}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
        >
          {ingredients.map((ing) => (
            <option key={ing.id} value={ing.id}>
              {ing.name} (per {ing.unit})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-8 text-center">Memuat grafik...</p>
      ) : data.length === 0 ? (
        <p className="text-xs text-slate-500 py-8 text-center">
          Belum ada riwayat perubahan harga untuk bahan ini. Coba update harga dulu di form di atas.
        </p>
      ) : (
        <div className="w-full h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(value: any) =>
                  'Rp ' + Number(value).toLocaleString('id-ID')
                }
              />
              <Line
                type="monotone"
                dataKey="price"
                stroke="#059669"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}