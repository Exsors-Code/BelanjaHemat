'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { generateMealPlan } from '@/lib/optimizer';
import PriceTrendChart from '@/components/PriceTrendChart';
import {
  Ingredient,
  Market,
  MarketComparison,
  MarketPrice,
  MealPlanResult,
  Recipe,
  RecipeIngredient,
} from '@/types/database';
import {
  ShoppingCart,
  Utensils,
  Wallet,
  Calendar,
  MapPin,
  ChefHat,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
  History,
  RefreshCw,
  Trophy,
} from 'lucide-react';

const AVAILABLE_TOOLS = ['Kompor', 'Wajan', 'Rice Cooker', 'Panci'];
const DIET_TAGS = ['Tinggi Protein', 'Vegetarian', 'Tanpa Cabai'];

interface SavedPlan {
  id: string;
  market_id: number;
  total_budget: number;
  total_days: number;
  daily_budget: number;
  created_at: string;
}

export default function HomePage() {
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [allMarketPrices, setAllMarketPrices] = useState<MarketPrice[]>([]);
  const [comparisons, setComparisons] = useState<MarketComparison[]>([]);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);
  const [marketPrices, setMarketPrices] = useState<MarketPrice[]>([]);
  const [history, setHistory] = useState<SavedPlan[]>([]);

  const [selectedMarketId, setSelectedMarketId] = useState<number | ''>('');
  const [budget, setBudget] = useState<number>(50000);
  const [days, setDays] = useState<number>(3);
  const [tools, setTools] = useState<string[]>(['Kompor', 'Wajan', 'Rice Cooker', 'Panci']);
  const [ownedIngredients, setOwnedIngredients] = useState<number[]>([]);

  // State Update Harga
  const [updateIngId, setUpdateIngId] = useState<number | ''>('');
  const [updatePrice, setUpdatePrice] = useState<number | ''>('');
  const [updatingPrice, setUpdatingPrice] = useState(false);
  const [chartRefreshKey, setChartRefreshKey] = useState(0);

  // State Checklist & Copy WA
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<MealPlanResult | null>(null);

  const fetchHistory = async () => {
    const { data } = await supabase
      .from('meal_plans')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);
    if (data) setHistory(data);
  };

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const [mRes, iRes, rRes, riRes, apRes] = await Promise.all([
          supabase.from('markets').select('*').order('id'),
          supabase.from('ingredients').select('*').order('name'),
          supabase.from('recipes').select('*').order('id'),
          supabase.from('recipe_ingredients').select('*'),
          supabase.from('market_prices').select('*'),
        ]);

        if (mRes.error) throw mRes.error;
        if (iRes.error) throw iRes.error;
        if (rRes.error) throw rRes.error;
        if (riRes.error) throw riRes.error;
        if (apRes.error) throw apRes.error;

        setMarkets(mRes.data || []);
        setIngredients(iRes.data || []);
        setRecipes(rRes.data || []);
        setRecipeIngredients(riRes.data || []);
        setAllMarketPrices(apRes.data || []);

        if (mRes.data && mRes.data.length > 0) setSelectedMarketId(mRes.data[0].id);
        if (iRes.data && iRes.data.length > 0) setUpdateIngId(iRes.data[0].id);

        await fetchHistory();
      } catch (err: any) {
        setError(err.message || 'Gagal memuat data dari Supabase.');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  const fetchPrices = async (marketId: number) => {
    const { data, error: pErr } = await supabase
      .from('market_prices')
      .select('*')
      .eq('market_id', marketId);
    if (!pErr && data) setMarketPrices(data);
  };

  useEffect(() => {
    if (!selectedMarketId) return;
    fetchPrices(Number(selectedMarketId));
  }, [selectedMarketId]);

  const toggleDietTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleTool = (tool: string) => {
    setTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  };

  const toggleIngredient = (id: number) => {
    setOwnedIngredients((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleCheckItem = (id: number) => {
    setCheckedItems((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budget || !days || !selectedMarketId) return;

    const filteredRecipes =
      selectedTags.length === 0
        ? recipes
        : recipes.filter((r) =>
            selectedTags.every((tag) => (r.diet_tags || []).includes(tag))
          );

    const plan = generateMealPlan({
      totalBudget: Number(budget),
      totalDays: Number(days),
      availableTools: tools,
      ownedIngredientIds: ownedIngredients,
      recipes: filteredRecipes,
      recipeIngredients,
      marketPrices,
      ingredients,
    });

    setResult(plan);
    setCheckedItems([]);

    const compList = markets.map((m) => {
      const pricesForMarket = allMarketPrices.filter((p) => p.market_id === m.id);
      const mPlan = generateMealPlan({
        totalBudget: Number(budget),
        totalDays: Number(days),
        availableTools: tools,
        ownedIngredientIds: ownedIngredients,
        recipes: filteredRecipes,
        recipeIngredients,
        marketPrices: pricesForMarket,
        ingredients,
      });
      return {
        market: m,
        totalEstimatedCost: mPlan.totalEstimatedCost,
        remainingBudget: mPlan.remainingBudget,
        isCheapest: false,
      };
    });

    const minCost = Math.min(...compList.map((c) => c.totalEstimatedCost));
    setComparisons(
      compList
        .map((c) => ({ ...c, isCheapest: c.totalEstimatedCost === minCost }))
        .sort((a, b) => a.totalEstimatedCost - b.totalEstimatedCost)
    );

    // Simpan ke riwayat Supabase
    await supabase.from('meal_plans').insert({
      market_id: Number(selectedMarketId),
      total_budget: plan.totalBudget,
      total_days: plan.totalDays,
      daily_budget: plan.dailyBudget,
    });
    fetchHistory();
  };

  const handleUpdatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMarketId || !updateIngId || !updatePrice) return;
    setUpdatingPrice(true);
    setNotice(null);
    setError(null);

    const { error: uErr } = await supabase.from('market_prices').upsert(
      {
        market_id: Number(selectedMarketId),
        ingredient_id: Number(updateIngId),
        price: Number(updatePrice),
        source: 'crowdsourced',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'market_id,ingredient_id' }
    );

    if (uErr) {
      setError(`Gagal update harga: ${uErr.message}`);
    } else {
      await fetchPrices(Number(selectedMarketId));
      const { data: apData } = await supabase.from('market_prices').select('*');
      if (apData) setAllMarketPrices(apData);
      setUpdatePrice('');
      setNotice('Harga pasar berhasil diperbarui!');
      setChartRefreshKey((k) => k + 1);
    }
    setUpdatingPrice(false);
  };

  const handleCopyWhatsApp = async () => {
    if (!result) return;
    const marketName = markets.find((m) => m.id === selectedMarketId)?.name || 'Pasar';
    const lines = [
      `*Daftar Belanja BelanjaHemat (${marketName})*`,
      `Durasi: ${result.totalDays} hari | Estimasi: ${formatRp(result.totalEstimatedCost)}`,
      '',
      ...result.shoppingList.map(
        (item) =>
          `${checkedItems.includes(item.ingredient.id) ? '✅' : '⬜'} ${item.ingredient.name} (${item.totalQuantity} ${item.ingredient.unit}) - ${formatRp(item.estimatedCost)}`
      ),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatRp = (num: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(num);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        Memuat data pasar Surabaya...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-sm font-medium">
            <Wallet className="w-4 h-4" />
            BelanjaHemat — Surabaya
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Rencana Makan Hemat Sesuai Harga Pasar
          </h1>
          <p className="text-slate-600 text-sm">
            Atur budget, durasi, alat masak, dan bahan sisa untuk mendapatkan menu &amp; daftar belanja optimal.
          </p>
        </header>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
            <strong>Error:</strong> {error}
          </div>
        )}
        {notice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm">
            {notice}
          </div>
        )}

        {/* Form Input Utama */}
        <form
          onSubmit={handleGenerate}
          className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                <MapPin className="w-4 h-4 text-emerald-600" />
                Lokasi Pasar
              </label>
              <select
                value={selectedMarketId}
                onChange={(e) => setSelectedMarketId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {markets.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.area})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                <Wallet className="w-4 h-4 text-emerald-600" />
                Total Budget (Rp)
              </label>
              <input
                type="number"
                min={5000}
                step={1000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                <Calendar className="w-4 h-4 text-emerald-600" />
                Durasi (Hari)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Alat Masak */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
              <ChefHat className="w-4 h-4 text-emerald-600" />
              Alat Masak yang Tersedia
            </label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_TOOLS.map((tool) => {
                const active = tools.includes(tool);
                return (
                  <button
                    type="button"
                    key={tool}
                    onClick={() => toggleTool(tool)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {tool}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preferensi Makan */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
              Preferensi Makan (Opsional)
            </label>
            <div className="flex flex-wrap gap-2">
              {DIET_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    type="button"
                    key={tag}
                    onClick={() => toggleDietTag(tag)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bahan Gratis */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Bahan yang Sudah Ada di Rumah (Gratis)
            </label>
            <div className="flex flex-wrap gap-2">
              {ingredients.map((ing) => {
                const active = ownedIngredients.includes(ing.id);
                return (
                  <button
                    type="button"
                    key={ing.id}
                    onClick={() => toggleIngredient(ing.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition ${
                      active
                        ? 'bg-amber-100 text-amber-800 border-amber-400'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {ing.name}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl transition cursor-pointer"
          >
            Buat Rencana Makan &amp; Daftar Belanja
          </button>
        </form>

        {/* Hasil Optimasi */}
        {result && (
          <div className="space-y-6">
            {comparisons.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="flex items-center gap-2 font-semibold text-base text-slate-900">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  Perbandingan Total Belanja Antar Pasar
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {comparisons.map((c) => (
                    <div
                      key={c.market.id}
                      className={`p-3 rounded-xl border ${
                        c.isCheapest
                          ? 'bg-emerald-50 border-emerald-400'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm text-slate-900">{c.market.name}</p>
                        {c.isCheapest && (
                          <span className="text-[10px] font-bold uppercase bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                            Termurah
                          </span>
                        )}
                      </div>
                      <p className="text-lg font-bold text-emerald-700 mt-1">
                        {formatRp(c.totalEstimatedCost)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Sisa budget: {formatRp(c.remainingBudget)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Target per Hari</p>
                <p className="text-xl font-bold text-slate-900">{formatRp(result.dailyBudget)}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Estimasi Total Belanja</p>
                <p className="text-xl font-bold text-emerald-600">{formatRp(result.totalEstimatedCost)}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Sisa Budget</p>
                <p className="text-xl font-bold text-blue-600">{formatRp(result.remainingBudget)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h2 className="flex items-center gap-2 font-semibold text-lg text-slate-900">
                  <Utensils className="w-5 h-5 text-emerald-600" />
                  Rekomendasi Menu ({result.selectedMeals.length} Hari)
                </h2>
                {result.selectedMeals.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Budget belum cukup untuk resep yang tersedia.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {result.selectedMeals.map((meal) => (
                      <div key={meal.day} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                            Hari {meal.day}
                          </span>
                          <span className="text-sm font-semibold text-slate-800">{formatRp(meal.cost)}</span>
                        </div>
                        <p className="font-semibold text-slate-900">{meal.recipe.title}</p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {meal.recipe.calories_per_serving ? (
                            <span className="text-[11px] bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">
                              ~{meal.recipe.calories_per_serving} kkal
                            </span>
                          ) : null}
                          {(meal.recipe.diet_tags || []).map((t) => (
                            <span key={t} className="text-[11px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                              {t}
                            </span>
                          ))}
                        </div>
                        <p className="text-xs text-slate-600">{meal.recipe.instructions}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-semibold text-lg text-slate-900">
                    <ShoppingCart className="w-5 h-5 text-emerald-600" />
                    Daftar Belanja
                  </h2>
                  {result.shoppingList.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyWhatsApp}
                      className="inline-flex items-center gap-1 text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg border border-emerald-200 transition cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Tersalin!' : 'Salin WA'}
                    </button>
                  )}
                </div>
                {result.shoppingList.length === 0 ? (
                  <p className="text-sm text-slate-500">Tidak ada bahan yang perlu dibeli.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {result.shoppingList.map((item) => {
                      const isChecked = checkedItems.includes(item.ingredient.id);
                      return (
                        <li
                          key={item.ingredient.id}
                          onClick={() => toggleCheckItem(item.ingredient.id)}
                          className="py-2.5 flex justify-between items-center text-sm cursor-pointer hover:bg-slate-50 px-1 rounded"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}}
                              className="w-4 h-4 accent-emerald-600"
                            />
                            <div className={isChecked ? 'line-through text-slate-400' : ''}>
                              <p className="font-medium">{item.ingredient.name}</p>
                              <p className="text-xs text-slate-500">
                                {item.totalQuantity} {item.ingredient.unit}
                              </p>
                            </div>
                          </div>
                          <span className={`font-semibold ${isChecked ? 'line-through text-slate-400' : 'text-slate-700'}`}>
                            {formatRp(item.estimatedCost)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Form Update Harga Pasar & Riwayat (2 kolom) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={handleUpdatePrice}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <h2 className="flex items-center gap-2 font-semibold text-base text-slate-900">
              <RefreshCw className="w-4 h-4 text-emerald-600" />
              Update Harga Pasar ({markets.find((m) => m.id === selectedMarketId)?.name})
            </h2>
            <select
              value={updateIngId}
              onChange={(e) => setUpdateIngId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {ingredients.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.name} (per {ing.unit})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={100}
              placeholder="Harga baru (Rp)"
              value={updatePrice}
              onChange={(e) => setUpdatePrice(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={updatingPrice}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium py-2 rounded-lg transition cursor-pointer"
            >
              {updatingPrice ? 'Menyimpan...' : 'Simpan Harga Terbaru'}
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="flex items-center gap-2 font-semibold text-base text-slate-900">
              <History className="w-4 h-4 text-emerald-600" />
              Riwayat Rencana Terbaru
            </h2>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada riwayat tersimpan.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {history.map((h) => (
                  <li key={h.id} className="py-2 flex justify-between items-center">
                    <div>
                      <p className="font-medium text-slate-800">
                        {markets.find((m) => m.id === h.market_id)?.name || 'Pasar'}
                      </p>
                      <p className="text-xs text-slate-500">{h.total_days} hari</p>
                    </div>
                    <span className="font-semibold text-emerald-700">{formatRp(h.total_budget)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Grafik Tren Harga (Lebar Penuh) */}
        <PriceTrendChart
          key={chartRefreshKey}
          marketId={selectedMarketId}
          marketName={markets.find((m) => m.id === selectedMarketId)?.name || ''}
          ingredients={ingredients}
        />
      </div>
    </main>
  );
}