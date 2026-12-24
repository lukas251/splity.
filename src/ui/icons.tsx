import Svg, { Circle, Path } from 'react-native-svg';
import { color } from './theme';

const paths = {
  back: 'M15 4.5 7.5 12l7.5 7.5',
  next: 'M9 4.5 16.5 12 9 19.5',
  close: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
  plus: 'M12 3v18M3 12h18',
  minus: 'M3 12h18',
  share: 'M12 15V3.5M7.5 8 12 3.5 16.5 8M6 11.5H5V20h14v-8.5h-1',
  check: 'M4.5 12.5 10 18 19.5 7',
  sliders: 'M3 7.5h9M17 7.5h4M3 16.5h4M12 16.5h9',
};

export function Icon({ name, size = 24, tint = color.white, stroke = 1.4 }: { name: keyof typeof paths; size?: number; tint?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <Path d={paths[name]} />
      {name === 'sliders' && <><Circle cx={14.5} cy={7.5} r={2.5} /><Circle cx={9.5} cy={16.5} r={2.5} /></>}
    </Svg>
  );
}
