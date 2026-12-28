import React from 'react';
import { ASSETS } from '../config/assets';

interface AtlasIconProps {
  rect: [number, number, number, number] | null;
  color?: string;
  size?: number;
  badgeText?: string;
}

const ATLAS_W = 1380;
const ATLAS_H = 1552;

export const AtlasIcon: React.FC<AtlasIconProps> = ({
  rect,
  color = '#38bdf8',
  size = 22,
  badgeText,
}) => {
  if (!rect) {
    return (
      <span
        className="atlas-fallback-dot"
        style={{
          width: size,
          height: size,
          borderColor: color,
          color,
        }}
      >
        {badgeText || '★'}
      </span>
    );
  }

  const [sx, sy, sw] = rect;
  const innerSize = Math.round(size * 0.72);
  const scale = innerSize / (sw || 96);

  return (
    <span
      className="atlas-icon-badge"
      style={{
        width: size,
        height: size,
        borderColor: color,
      }}
    >
      <span
        className="atlas-icon-sprite"
        style={{
          width: innerSize,
          height: innerSize,
          backgroundImage: `url(${ASSETS.atlasWebp})`,
          backgroundSize: `${ATLAS_W * scale}px ${ATLAS_H * scale}px`,
          backgroundPosition: `-${sx * scale}px -${sy * scale}px`,
        }}
      />
    </span>
  );
};
