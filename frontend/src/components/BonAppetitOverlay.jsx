export default function BonAppetitOverlay({ recipeTitle, onClose }) {
  return (
    <div className="bon-overlay" onClick={onClose}>
      {/* Жёлтое свечение из центра */}
      <div className="bon-glow" />

      {/* Крутящиеся чёрные лучи по кругу */}
      <div className="bon-rays" />

      {/* Центральный блок с надписью */}
      <div className="bon-content" onClick={(e) => e.stopPropagation()}>
        <div className="bon-stars">★ ★ ★</div>
        <h2 className="bon-title">BON APPÉTIT!</h2>
        <p className="bon-subtitle">{recipeTitle}</p>
        <button type="button" className="bon-close-btn" onClick={onClose}>
          ПРИЯТНОГО АППЕТИТА! 🍽️
        </button>
      </div>
    </div>
  );
}