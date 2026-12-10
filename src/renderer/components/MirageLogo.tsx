import React from 'react';
import logoUrl from '../assets/mirage-logo.png';

interface MirageLogoProps {
  size?: number;
}

export const MirageLogo: React.FC<MirageLogoProps> = ({ size = 30 }) => (
  <img
    src={logoUrl}
    width={size}
    height={size}
    alt=""
    aria-hidden="true"
    style={{ display: 'block', objectFit: 'contain', flexShrink: 0 }}
  />
);
