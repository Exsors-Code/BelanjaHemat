import {
  Ingredient,
  MarketPrice,
  MealPlanResult,
  Recipe,
  RecipeIngredient,
} from '@/types/database';

interface OptimizerInput {
  totalBudget: number;
  totalDays: number;
  availableTools: string[];
  ownedIngredientIds: number[]; // ID bahan yang sudah ada di rumah
  recipes: Recipe[];
  recipeIngredients: RecipeIngredient[];
  marketPrices: MarketPrice[];
  ingredients: Ingredient[];
}

export function generateMealPlan(input: OptimizerInput): MealPlanResult {
  const {
    totalBudget,
    totalDays,
    availableTools,
    ownedIngredientIds,
    recipes,
    recipeIngredients,
    marketPrices,
    ingredients,
  } = input;

  const dailyBudget = Math.floor(totalBudget / totalDays);

  // Buat map harga bahan untuk pencarian cepat
  const priceMap = new Map<number, number>();
  marketPrices.forEach((mp) => {
    priceMap.set(mp.ingredient_id, mp.price);
  });

  // Buat map detail bahan
  const ingredientMap = new Map<number, Ingredient>();
  ingredients.forEach((ing) => {
    ingredientMap.set(ing.id, ing);
  });

  // 1. Filter resep yang alat masaknya tersedia
  const compatibleRecipes = recipes.filter((recipe) =>
    recipe.required_tools.every((tool) => availableTools.includes(tool))
  );

  // Jika tidak ada resep yang cocok dengan alat, fallback ke semua resep
  const candidateRecipes =
    compatibleRecipes.length > 0 ? compatibleRecipes : recipes;

  // 2. Hitung estimasi biaya untuk setiap resep
  const recipesWithCost = candidateRecipes
    .map((recipe) => {
      const reqs = recipeIngredients.filter((ri) => ri.recipe_id === recipe.id);
      let cost = 0;

      reqs.forEach((ri) => {
        // Jika bahan sudah dimiliki user, biayanya dianggap 0
        if (!ownedIngredientIds.includes(ri.ingredient_id)) {
          const unitPrice = priceMap.get(ri.ingredient_id) || 0;
          cost += unitPrice * Number(ri.quantity);
        }
      });

      return { recipe, cost: Math.round(cost), reqs };
    })
    .sort((a, b) => a.cost - b.cost); // Urutkan dari yang paling murah (greedy)

  // 3. Pilih menu untuk tiap hari
  const selectedMeals: MealPlanResult['selectedMeals'] = [];
  const shoppingMap = new Map<number, { totalQuantity: number; estimatedCost: number }>();
  let remainingBudget = totalBudget;

  for (let day = 1; day <= totalDays; day++) {
    // Cari resep termurah yang masih muat dengan sisa budget harian / total
    // Agar variasi menu tetap ada, kita putar indeks resep yang muat
    const affordable = recipesWithCost.filter((r) => r.cost <= remainingBudget);
    if (affordable.length === 0) break;

    const chosen = affordable[(day - 1) % affordable.length];

    selectedMeals.push({
      day,
      recipe: chosen.recipe,
      cost: chosen.cost,
    });

    remainingBudget -= chosen.cost;

    // 4. Akumulasi daftar belanja
    chosen.reqs.forEach((ri) => {
      if (!ownedIngredientIds.includes(ri.ingredient_id)) {
        const unitPrice = priceMap.get(ri.ingredient_id) || 0;
        const qty = Number(ri.quantity);
        const existing = shoppingMap.get(ri.ingredient_id);

        if (existing) {
          existing.totalQuantity += qty;
          existing.estimatedCost += unitPrice * qty;
        } else {
          shoppingMap.set(ri.ingredient_id, {
            totalQuantity: qty,
            estimatedCost: unitPrice * qty,
          });
        }
      }
    });
  }

  const shoppingList = Array.from(shoppingMap.entries()).map(
    ([ingredientId, data]) => {
      const ingredient = ingredientMap.get(ingredientId)!;
      const unitPrice = priceMap.get(ingredientId) || 0;
      const rawQty = data.totalQuantity;

      // Pembulatan realistis untuk belanja di pasar
      let roundedQty = rawQty;
      const unit = ingredient.unit.toLowerCase();
      if (unit === 'ons') {
        // Minimal 0.5 ons, kelipatan 0.5 ons
        roundedQty = Math.max(0.5, Math.ceil(rawQty * 2) / 2);
      } else {
        // Satuan lain (sachet, ikat, butir, potong, bungkus) dibulatkan ke atas (integer)
        roundedQty = Math.ceil(rawQty);
      }

      return {
        ingredient,
        totalQuantity: roundedQty,
        estimatedCost: Math.round(roundedQty * unitPrice),
      };
    }
  );

  const totalEstimatedCost = totalBudget - remainingBudget;

  return {
    totalBudget,
    totalDays,
    dailyBudget,
    totalEstimatedCost,
    remainingBudget,
    selectedMeals,
    shoppingList,
  };
}