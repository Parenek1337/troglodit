import { useState, useEffect } from 'react';
import BonAppetitOverlay from './BonAppetitOverlay';
import dish1 from '../assets/dish1.jpg';

// Извлекаем время (в секундах) из текста шага: "5 минут", "3–4 мин", "30 сек"
function extractTimerSeconds(stepText) {
  const match = stepText.match(
    /(\d+)(?:\s*[-–]\s*\d+)?\s*(минут[уы]?|мин\.?|секунд[уы]?|сек\.?)/i
  );
  if (!match) return null;

  const value = parseInt(match[1], 10);
  if (!value || value <= 0) return null;

  const unit = match[2].toLowerCase();
  return unit.startsWith('сек') ? value : value * 60;
}

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function StepTimer({ initialSeconds }) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);

  // Если шаг изменился после замены ингредиента — обновляем таймер
  useEffect(() => {
    setSecondsLeft(initialSeconds);
    setIsRunning(false);
  }, [initialSeconds]);

  useEffect(() => {
    if (!isRunning || secondsLeft <= 0) return;

    const timerId = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  }, [isRunning, secondsLeft]);

  const isFinished = secondsLeft === 0;

  const handleToggle = (e) => {
    e.stopPropagation();
    if (isFinished) {
      setSecondsLeft(initialSeconds);
      setIsRunning(true);
    } else {
      setIsRunning((prev) => !prev);
    }
  };

  const handleReset = (e) => {
    e.stopPropagation();
    setIsRunning(false);
    setSecondsLeft(initialSeconds);
  };

  return (
    <div className="step-timer-wrap" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={`step-timer-btn ${isRunning ? 'running' : ''} ${
          isFinished ? 'finished' : ''
        }`}
        onClick={handleToggle}
        title={isRunning ? 'Пауза' : 'Запустить таймер'}
      >
        {isFinished
          ? '✓ ГОТОВО!'
          : `${isRunning ? '⏸' : '⏱'} ${formatTime(secondsLeft)}`}
      </button>

      {(isRunning || secondsLeft !== initialSeconds) && (
        <button
          type="button"
          className="step-timer-reset"
          onClick={handleReset}
          title="Сбросить таймер"
        >
          ↺
        </button>
      )}
    </div>
  );
}

export default function RecipeDetail({
  recipe,
  onBack,
  backLabel,
  onReplaceIngredient,
  replacingId,
  isFavorite,
  onToggleFavorite,
}) {
  const [doneSteps, setDoneSteps] = useState([]);
  const [showBonAppetit, setShowBonAppetit] = useState(false);

  useEffect(() => {
    setDoneSteps([]);
    setShowBonAppetit(false);
  }, [recipe.id]);

  const toggleStep = (index) => {
    const isAlreadyDone = doneSteps.includes(index);
    const nextDone = isAlreadyDone
      ? doneSteps.filter((i) => i !== index)
      : [...doneSteps, index];

    setDoneSteps(nextDone);

    if (
      !isAlreadyDone &&
      nextDone.length === recipe.steps.length &&
      recipe.steps.length > 0
    ) {
      setTimeout(() => {
        setShowBonAppetit(true);
      }, 250);
    }
  };

  return (
    <div className="detail-view">
      {showBonAppetit && (
        <BonAppetitOverlay
          recipeTitle={recipe.title}
          onClose={() => setShowBonAppetit(false)}
        />
      )}

      <div className="view-topbar">
        <button type="button" className="pixel-back-btn" onClick={onBack}>
          {backLabel || '← К СПИСКУ РЕЦЕПТОВ'}
        </button>

        <div className="topbar-right">
          <button
            type="button"
            className={`fav-detail-btn ${isFavorite ? 'saved' : ''}`}
            onClick={() => onToggleFavorite(recipe)}
          >
            {isFavorite ? '★ В ИЗБРАННОМ' : '☆ В ИЗБРАННОЕ'}
          </button>
        </div>
      </div>

      <div className="detail-hero">
        <img
          src={recipe.image}
          alt={recipe.title}
          className="detail-img"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = dish1;
          }}
        />
        <div className="detail-hero-info">
          <div className="detail-badges-row">
            <span className="detail-badge">{recipe.badge}</span>
            <span className="detail-time-pill">
              ⏱ {recipe.timeMinutes} мин • {recipe.difficulty}
            </span>
          </div>
          <h2 className="detail-title">{recipe.title}</h2>
          <p className="detail-desc">{recipe.description}</p>

          {/* КБЖУ СРАЗУ ПОСЛЕ ОПИСАНИЯ */}
          {recipe.nutrition && (
            <div className="nutrition-bar">
              <div className="nutri-box nutri-kcal">
                <span className="nutri-val">{recipe.nutrition.calories}</span>
                <span className="nutri-lbl">ККАЛ</span>
              </div>
              <div className="nutri-box">
                <span className="nutri-val">{recipe.nutrition.protein} г</span>
                <span className="nutri-lbl">БЕЛКИ</span>
              </div>
              <div className="nutri-box">
                <span className="nutri-val">{recipe.nutrition.fat} г</span>
                <span className="nutri-lbl">ЖИРЫ</span>
              </div>
              <div className="nutri-box">
                <span className="nutri-val">{recipe.nutrition.carbs} г</span>
                <span className="nutri-lbl">УГЛЕВОДЫ</span>
              </div>
            </div>
          )}

          <div className="detail-appliances">
            Посуда: <strong>{recipe.appliances.join(', ')}</strong>
          </div>
        </div>
      </div>

      {/* ИНГРЕДИЕНТЫ С КНОПКОЙ ЗАМЕНЫ */}
      <div className="detail-section">
        <h3 className="section-title">
          ИНГРЕДИЕНТЫ (НЕТ ПРОДУКТА? НАЖМИ «ЗАМЕНИТЬ»)
        </h3>
        <ul className="ingredients-list">
          {recipe.ingredients.map((ing) => {
            const isReplacing = replacingId === ing.id;
            return (
              <li
                key={ing.id}
                className={`ingredient-row ${ing.replaced ? 'is-replaced' : ''}`}
              >
                <div className="ingredient-info">
                  <span className="ingredient-name">{ing.name}</span>
                  <span className="ingredient-amount">{ing.amount}</span>
                  {ing.replaced && (
                    <span className="replaced-tag">✓ {ing.replacementNote}</span>
                  )}
                </div>

                {!ing.replaced && (
                  <button
                    type="button"
                    className="replace-btn"
                    disabled={replacingId !== null}
                    onClick={() => onReplaceIngredient(recipe.id, ing.id)}
                  >
                    {isReplacing ? 'ИИ ДУМАЕТ...' : '🔄 ЗАМЕНИТЬ'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* ШАГИ ПРИГОТОВЛЕНИЯ С ТАЙМЕРАМИ */}
      <div className="detail-section">
        <h3 className="section-title">
          ПОШАГОВЫЙ РЕЦЕПТ ({doneSteps.length}/{recipe.steps.length})
        </h3>
        <ol className="steps-list">
          {recipe.steps.map((step, idx) => {
            const isDone = doneSteps.includes(idx);
            const timerSeconds = extractTimerSeconds(step);

            return (
              <li
                key={idx}
                className={`step-item ${isDone ? 'done' : ''}`}
                onClick={() => toggleStep(idx)}
              >
                <span className="step-num">{isDone ? '✓' : idx + 1}</span>
                <div className="step-content">
                  <span className="step-text">{step}</span>
                  {timerSeconds && <StepTimer initialSeconds={timerSeconds} />}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}