import dish1 from '../assets/dish1.jpg';

export default function RecipeList({
  recipes,
  onSelect,
  onBack,
  isFavorite,
  onToggleFavorite,
  title,
  emptyText,
}) {
  return (
    <div className="results-view">
      <div className="view-topbar">
        <button type="button" className="pixel-back-btn" onClick={onBack}>
          ← НА ГЛАВНУЮ
        </button>
        <span className="results-count">
          {title || `НАЙДЕНО ВАРИАНТОВ: ${recipes.length}`}
        </span>
      </div>

      {recipes.length === 0 ? (
        <div className="empty-fav-box">
          <div style={{ fontSize: 36, marginBottom: 10 }}>⭐</div>
          <div>{emptyText || 'Здесь пока пусто.'}</div>
        </div>
      ) : (
        <div className="recipes-grid">
          {recipes.map((recipe) => {
            const saved = isFavorite(recipe.id);
            return (
              <article
                key={recipe.id}
                className="recipe-card"
                onClick={() => onSelect(recipe)}
              >
                <div className="recipe-card-img-wrap">
                  {recipe.image ? (
                    <img
                      src={recipe.image}
                      alt={recipe.title}
                      className="recipe-card-img"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = dish1;
                      }}
                    />
                  ) : (
                    <div className="img-loading-placeholder">
                      🎨 РИСУЕМ БЛЮДО...
                    </div>
                  )}
                  <span className="recipe-badge">{recipe.badge}</span>
                  <button
                    type="button"
                    className={`fav-card-btn ${saved ? 'saved' : ''}`}
                    title={saved ? 'Убрать из избранного' : 'Сохранить в избранное'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(recipe);
                    }}
                  >
                    {saved ? '★' : '☆'}
                  </button>
                  {recipe.matchPercent && (
                    <span className="match-badge">
                      Совпадение {recipe.matchPercent}%
                    </span>
                  )}
                </div>

                <div className="recipe-card-body">
                  <h3 className="recipe-card-title">{recipe.title}</h3>
                  <p className="recipe-card-desc">{recipe.description}</p>

                  <div className="recipe-meta">
                    <span>⏱ {recipe.timeMinutes} мин</span>
                    {recipe.nutrition && (
                      <span>🔥 {recipe.nutrition.calories} ккал</span>
                    )}
                  </div>

                  <button type="button" className="open-recipe-btn">
                    ОТКРЫТЬ РЕЦЕПТ →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}