import forkImg from '../assets/fork.png';
import spoonImg from '../assets/spoon.png';
import knifeImg from '../assets/knife.png';

const ICONS = [forkImg, spoonImg, knifeImg];
const COLS = 28;
const ROWS = 18;

export default function PixelBackground() {
  const cells = [];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const typeIndex = (c + r) % 3;
      const src = ICONS[typeIndex];
      const delay = `${-(typeIndex * 2.5)}s`;

      cells.push(
        <div key={`${r}-${c}`} className="bg-cell">
          <div className="bg-dot" />
          <div className="utensil-spin" style={{ animationDelay: delay }}>
            <img src={src} alt="" className="utensil-img" />
          </div>
        </div>
      );
    }
  }

  return (
    <div className="pixel-bg" aria-hidden="true">
      <div className="pixel-bg-grid">{cells}</div>
    </div>
  );
}