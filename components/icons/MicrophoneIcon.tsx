import React from "react";
import Svg, {Path} from "react-native-svg";

export const MicrophoneIcon: React.FC<{size?: number; color?: string}> = ({
  size = 24,
  color = "currentColor",
}) => (
  <Svg viewBox="0 0 24 24" fill={color} width={size} height={size}>
    <Path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v4.5a3.75 3.75 0 1 1-7.5 0V4.5Z" />
    <Path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291A6.751 6.751 0 0 1 5.25 12.75v-1.5A.75.75 0 0 1 6 10.5Z" />
  </Svg>
);
