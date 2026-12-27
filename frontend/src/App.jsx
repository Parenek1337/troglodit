import { useState, useEffect } from 'react';
import PixelBackground from './components/PixelBackground';
import RecipeForm from './components/RecipeForm';
import RecipeList from './components/RecipeList';
import RecipeDetail from './components/RecipeDetail';
import { generateRecipesApi, replaceIngredientApi, generateImageApi } from './api/recipes';
import logoImg from './assets/logo.png';
import dish1 from './assets/dish1.jpg';
import dish2 from './assets/dish2.jpg';
import dish3 from './assets/dish3.jpg';

const FALLBACK_IMAGES = [dish1, dish2, dish3];
const STORAGE_KEY = 'troglodit_favorites_v1';

export default function App() {
  const [screen, setScreen] = useState('form'); // 'form' | 'loading' | 'results' | 'favorites' | 'detail'
  const [returnScreen, setReturnScreen] = useState('results');

  const [recipes, setRecipes] = useState([]);
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [replacingId, setReplacingId] = useState(null);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
    } catch (e) {
      console.warn('Не удалось сохранить в localStorage:', e);
    }
  }, [favorites]);

  const isFavorite = (recipeId) => favorites.some((f) => f.id === recipeId);

  const toggleFavorite = (recipe) => {
    setFavorites((prev) =>
      prev.some((f) => f.id === recipe.id)
        ? prev.filter((f) => f.id !== recipe.id)
        : [recipe, ...prev]
    );
  };

  const openRecipe = (recipe, fromScreen) => {
    setSelectedRecipe(recipe);
    setReturnScreen(fromScreen);
    setScreen('detail');
  };

  const handleSearch = async (formData) => {
    setApiError('');
    setScreen('loading');

    try {
      const data = await generateRecipesApi({
        ingredients: formData.ingredients,
        appliances: formData.appliances,
        difficultyTitle: formData.difficulty.title,
        difficultySub: formData.difficulty.sub,
      });

      const initialRecipes = (data.recipes || []).map((r) => ({
        ...r,
        image: null, // пока рисуется
      }));

      setRecipes(initialRecipes);
      setScreen('results');

      // Догружаем картинки строго ПО ОЧЕРЕДИ, чтобы не ловить лимит
      for (let i = 0; i < initialRecipes.length; i++) {
        const item = initialRecipes[i];
        try {
          const imgRes = await generateImageApi(item.imagePrompt || item.title);
          const finalImg =
            imgRes?.image || FALLBACK_IMAGES[i % FALLBACK_IMAGES.length];

          setRecipes((prev) =>
            prev.map((r) => (r.id === item.id ? { ...r, image: finalImg } : r))
          );
          setSelectedRecipe((prev) =>
            prev && prev.id === item.id ? { ...prev, image: finalImg } : prev
          );
        } catch {
          const fallback = FALLBACK_IMAGES[i % FALLBACK_IMAGES.length];
          setRecipes((prev) =>
            prev.map((r) => (r.id === item.id ? { ...r, image: fallback } : r))
          );
        }
      }
    } catch (err) {
      setApiError(`Ошибка связи с ИИ: ${err.message}. Проверь, запущен ли backend.`);
      setScreen('form');
    }
  };

  const handleReplaceIngredient = async (recipeId, ingredientId) => {
    if (!selectedRecipe || selectedRecipe.id !== recipeId) return;

    setReplacingId(ingredientId);
    setApiError('');

    try {
      const swap = await replaceIngredientApi(selectedRecipe, ingredientId);

      const applySwap = (recipe) => {
        if (recipe.id !== recipeId) return recipe;
        const updatedIngredients = recipe.ingredients.map((ing) =>
          ing.id === ingredientId
            ? {
                ...ing,
                name: swap.newName,
                amount: swap.newAmount,
                replaced: true,
                replacementNote: swap.note,
              }
            : ing
        );
        return {
          ...recipe,
          ingredients: updatedIngredients,
          steps: swap.updatedSteps || recipe.steps,
        };
      };

      const updatedCurrent = applySwap(selectedRecipe);
      setSelectedRecipe(updatedCurrent);
      setRecipes((prev) => prev.map(applySwap));
      setFavorites((prev) => prev.map(applySwap));
    } catch (err) {
      setApiError(`Не удалось заменить ингредиент: ${err.message}`);
    } finally {
      setReplacingId(null);
    }
  };

  return (
    <>
      <PixelBackground />

      <main className="app-shell">
        <header className="hero-header">
          <img
            src={logoImg}
            alt="ТРОГЛОДИТ"
            className="hero-logo"
            onClick={() => setScreen('form')}
            style={{ cursor: 'pointer' }}
            title="На главную"
          />
          <div className="hero-subtitle">
            УМНЫЙ ГЕНЕРАТОР РЕЦЕПТОВ ИЗ ПРОДУКТОВ В ХОЛОДИЛЬНИКЕ
          </div>
        </header>

        <section className="retro-window">
          <div className="window-bar">
            <div className="window-dots">
              <span className="dot dot-red" />
              <span className="dot dot-yellow" />
              <span className="dot dot-green" />
            </div>

            <div className="window-bar-actions">
              <button
                type="button"
                className={`window-fav-btn ${screen === 'favorites' ? 'active' : ''}`}
                onClick={() =>
                  setScreen(screen === 'favorites' ? 'form' : 'favorites')
                }
              >
                ★ ИЗБРАННОЕ ({favorites.length})
              </button>
              <span
                className="window-close"
                style={{ cursor: 'pointer' }}
                onClick={() => setScreen('form')}
                title="Вернуться в начало"
              >
                ✕
              </span>
            </div>
          </div>

          <div className="window-body">
            {apiError && (
              <div className="form-error" style={{ marginBottom: 14 }}>
                {apiError}
              </div>
            )}

            {screen === 'form' && <RecipeForm onSubmit={handleSearch} />}

            {screen === 'loading' && (
              <div className="pixel-loader-box">
                <div className="loader-icon">🍳</div>
                <div className="loader-title">ТРОГЛОДИТ ШЕВЕЛИТ МОЗГАМИ...</div>
                <p className="loader-sub">
                  Gemini придумывает рецепты, считает КБЖУ и рисует блюда
                </p>
                <div className="loader-bar">
                  <div className="loader-bar-fill" />
                </div>
              </div>
            )}

            {screen === 'results' && (
              <RecipeList
                recipes={recipes}
                onSelect={(recipe) => openRecipe(recipe, 'results')}
                onBack={() => setScreen('form')}
                isFavorite={isFavorite}
                onToggleFavorite={toggleFavorite}
              />
            )}

            {screen === 'favorites' && (
              <RecipeList
                recipes={favorites}
                title={`ИЗБРАННЫЕ РЕЦЕПТЫ: ${favorites.length}`}
                emptyText="Вы ещё не сохранили ни одного рецепта. Нажмите ★ на понравившемся блюде!"
                onSelect={(recipe) => openRecipe(recipe, 'favorites')}
                onBack={() => setScreen('form')}
                isFavorite={isFavorite}
                onToggleFavorite={toggleFavorite}
              />
            )}

            {screen === 'detail' && selectedRecipe && (
              <RecipeDetail
                recipe={selectedRecipe}
                onBack={() => setScreen(returnScreen)}
                backLabel={
                  returnScreen === 'favorites'
                    ? '← В ИЗБРАННОЕ'
                    : '← К СПИСКУ РЕЦЕПТОВ'
                }
                onReplaceIngredient={handleReplaceIngredient}
                replacingId={replacingId}
                isFavorite={isFavorite(selectedRecipe.id)}
                onToggleFavorite={toggleFavorite}
              />
            )}
          </div>
        </section>
      </main>
    </>
  );
}