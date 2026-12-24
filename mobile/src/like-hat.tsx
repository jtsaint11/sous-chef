import Svg, { Path } from "react-native-svg";

const CROWN =
  "M50 1.2C57.2 1.2 62.6 5.4 64.6 12.2C70.4 10.2 77.6 13.4 80.6 20.2C88.2 18.2 97.4 24.6 98.6 34.6C99.6 43.2 94.2 51.2 86.4 55.4C83.2 63.6 81.2 74.2 80.6 85.6C71.2 83.8 61 82.8 50 82.6C39 82.8 28.8 83.8 19.4 85.6C18.8 74.2 16.8 63.6 13.6 55.4C5.8 51.2 0.4 43.2 1.4 34.6C2.6 24.6 11.8 18.2 19.4 20.2C22.4 13.4 29.6 10.2 35.4 12.2C37.4 5.4 42.8 1.2 50 1.2Z";
const BAND =
  "M18.8 90.4C28.6 88.4 39 87.4 50 87.2C61 87.4 71.4 88.4 81.2 90.4L81.6 101.6C81.6 102.6 80.6 103.2 79.4 103.2H20.6C19.4 103.2 18.4 102.6 18.4 101.6Z";

export function LikeHat({ liked, color, size = 18 }: { liked: boolean; color: string; size?: number }) {
  const paint = liked ? "#E85D04" : color;
  return (
    <Svg width={size} height={size} viewBox="-6 -6 112 118">
      <Path d={CROWN} fill={liked ? paint : "none"} stroke={paint} strokeWidth={liked ? 0 : 8} strokeLinejoin="round" strokeLinecap="round" />
      <Path d={BAND} fill={liked ? paint : "none"} stroke={paint} strokeWidth={liked ? 0 : 7.5} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}
