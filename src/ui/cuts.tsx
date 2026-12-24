import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, LinearTransition, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Segment } from '../core/plan';
import { color } from './theme';

/** Above this, gaps are thinner than a pixel. */
const MAX_VISIBLE_CUTS = 72;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The whole video, uncut: a ring that draws itself once. */
export function WholeRing({ size, tint }: { size: number; tint: string }) {
  const r = size / 2 - 1;
  const length = 2 * Math.PI * r;
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.value = withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) });
  }, [drawn]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));
  return (
    <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
      <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={tint} strokeWidth={1.5} fill="none" strokeDasharray={`${length} ${length}`} animatedProps={props} />
    </Svg>
  );
}

function arc(size: number, r: number, from: number, to: number) {
  const point = (f: number) => {
    const a = 2 * Math.PI * f - Math.PI / 2;
    return `${size / 2 + r * Math.cos(a)} ${size / 2 + r * Math.sin(a)}`;
  };
  return `M${point(from)} A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)}`;
}

/** The same ring, cut where the video is cut. It fills as each part is written. */
export function CutRing({ size, segments, progress }: { size: number; segments: Segment[]; progress: number }) {
  const stroke = 7;
  const r = size / 2 - stroke;
  const total = segments.length ? segments[segments.length - 1].end : 1;
  const whole = segments.length < 2 || segments.length > MAX_VISIBLE_CUTS;
  const arcs = whole ? [{ start: 0, end: total }] : segments;
  const gap = whole ? 0.0005 : Math.min(5, (2 * Math.PI * r) / arcs.length / 3) / (2 * Math.PI * r) / 2;
  return (
    <Svg width={size} height={size}>
      {arcs.map((s, i) => {
        const from = s.start / total + gap;
        const to = s.end / total - gap;
        if (to <= from) return null;
        const filled = Math.min(to, progress);
        return [
          <Path key={`b${i}`} d={arc(size, r, from, to)} stroke={color.line} strokeWidth={stroke} fill="none" />,
          filled > from && <Path key={`f${i}`} d={arc(size, r, from, filled)} stroke={color.violet} strokeWidth={stroke} fill="none" />,
        ];
      })}
    </Svg>
  );
}

/** Live preview of the cuts on the video's timeline, to scale. */
export function CutStrip({ segments }: { segments: Segment[] }) {
  const crowded = segments.length > MAX_VISIBLE_CUTS;
  const shown = crowded ? segments.slice(0, 1).map((s) => ({ ...s, end: segments[segments.length - 1].end })) : segments;
  return (
    <View style={{ flexDirection: 'row', height: 36, gap: shown.length > 30 ? 1.5 : 3 }} accessible={false}>
      {shown.map((s, i) => (
        <Animated.View
          key={i}
          layout={LinearTransition.duration(260)}
          style={{ flexGrow: s.end - s.start, flexBasis: 0, backgroundColor: color.violet, borderRadius: Math.min(6, 90 / shown.length) }}
        />
      ))}
    </View>
  );
}
