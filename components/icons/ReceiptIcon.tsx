import React from 'react';
import Svg, { Path } from 'react-native-svg';

export const ReceiptIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = 'currentColor',
}) => (
  <Svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke={color}
    width={size}
    height={size}
  >
    <Path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-1.5h5.25m-5.25 0h3m-3 0h-1.5m3 0H9m-9 6h12m-12 0a9 9 0 0 1 9-9m8.25 9h.75M9 18.75l-1.5-1.5m1.5 1.5-1.5 1.5m1.5-1.5V12m6.75 4.5l-1.5-1.5m1.5 1.5l-1.5 1.5m1.5-1.5V12"
    />
  </Svg>
);
