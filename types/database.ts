export interface Market {
  id: number;
  name: string;
  city: string;
  area: string;
  address: string | null;
}

export interface Ingredient {
  id: number;
  name: string;
  unit: string;
  category: string;
}

export interface MarketPrice {
  id: number;
  market_id: number;
  ingredient_id: number;
  price: number;
  updated_at: string;
  ingredient?: Ingredient;
}

export interface Recipe {
  diet_tags?: string[];
  calories_per_serving?: number;
  id: number;
  title: string;
  instructions: string;
  required_tools: string[];
  estimated_servings: number;
}

export interface RecipeIngredient {
  recipe_id: number;
  ingredient_id: number;
  quantity: number;
  ingredient?: Ingredient;
}

export interface MealPlanResult {
  totalBudget: number;
  totalDays: number;
  dailyBudget: number;
  totalEstimatedCost: number;
  remainingBudget: number;
  selectedMeals: {
    day: number;
    recipe: Recipe;
    cost: number;
  }[];
  shoppingList: {
    ingredient: Ingredient;
    totalQuantity: number;
    estimatedCost: number;
  }[];
}
export interface MarketComparison {
  market: Market;
  totalEstimatedCost: number;
  remainingBudget: number;
  isCheapest: boolean;
}