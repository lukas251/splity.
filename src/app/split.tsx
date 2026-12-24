import Slider from '@react-native-community/slider';
import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { formatDuration, LENGTH_STEPS, nearestStep, parseDuration } from '../core/format';
import { estimateParts, maxEqualParts, planCuts, type Segment, type SplitMode } from '../core/plan';
import { PRESETS, type PresetId } from '../core/presets';
import { keyframeBefore } from '../native/cutter';
import { useApp } from '../state';
import { CutStrip } from '../ui/cuts';
import { Icon } from '../ui/icons';
import { Button, haptic, Header, notify, Press, Screen, Txt } from '../ui/kit';
import { color, font } from '../ui/theme';

/** Shown for an instant, until the real keyframes have been read. */
function evenCuts(duration: number, mode: SplitMode): Segment[] {
  const step = mode.kind === 'length' ? mode.seconds : duration / mode.count;
  return Array.from({ length: estimateParts(duration, mode) }, (_, i) => ({ start: i * step, end: Math.min(duration, (i + 1) * step) }));
}

export default function SplitSettings() {
  const { t, video, pro, remaining, setJob } = useApp();
  const [presetId, setPresetId] = useState<PresetId>('instagram');
  const [kind, setKind] = useState<SplitMode['kind']>('length');
  const [seconds, setSeconds] = useState(30);
  const [count, setCount] = useState(3);
  const [text, setText] = useState<string | null>(null);
  const [exact, setExact] = useState<{ key: string; segments: Segment[] } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const most = maxEqualParts(video?.duration ?? 0);
  const parts = Math.min(count, most);
  const mode = useMemo<SplitMode>(() => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (preset) return { kind: 'length', seconds: preset.seconds };
    return kind === 'length' ? { kind, seconds } : { kind, count: parts };
  }, [presetId, kind, seconds, parts]);
  const key = `${video?.uri} ${JSON.stringify(mode)}`;

  useEffect(() => {
    if (!video) return;
    let current = true;
    const timer = setTimeout(async () => {
      const segments = await planCuts(video.duration, mode, keyframeBefore(video)).catch(() => null);
      if (current && segments) setExact({ key, segments });
    }, 80);
    return () => { current = false; clearTimeout(timer); };
  }, [video, mode, key]);

  if (!video) return <Redirect href="/" />;
  const ready = exact?.key === key;
  const segments = ready ? exact.segments : evenCuts(video.duration, mode);

  const start = async () => {
    if (!pro && (presetId === 'custom' || remaining === 0)) return router.push('/pro');
    try {
      const final = ready ? exact.segments : await planCuts(video.duration, mode, keyframeBefore(video));
      setJob({ video, presetId, mode, segments: final });
      router.push('/processing');
    } catch {
      notify(t('errRead'));
    }
  };

  const commitText = () => {
    const value = text === null ? null : parseDuration(text);
    if (value) setSeconds(value);
    setText(null);
  };

  return (
    <Screen>
      <Header title={t('splitTitle')} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {[...PRESETS, { id: 'custom' as const, seconds: 0 }].map((p) => {
              const selected = p.id === presetId;
              return (
                <Press
                  key={p.id}
                  role="radio"
                  selected={selected}
                  feedback="tick"
                  style={[styles.card, selected && styles.cardOn]}
                  onPress={() => {
                    setPresetId(p.id);
                    if (p.id === 'custom') setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
                  }}>
                  <View style={{ flex: 1 }}>
                    <Txt size="heading">{t(p.id)}</Txt>
                    {p.id === 'custom' && <Txt size="small" soft>{t('customHint')}</Txt>}
                  </View>
                  {p.id !== 'custom' ? (
                    <Txt soft={!selected}>{p.seconds < 120 ? `${p.seconds} s` : `${p.seconds / 60} min`}</Txt>
                  ) : (
                    !pro && <View style={styles.proTag}><Txt size="small">Pro</Txt></View>
                  )}
                </Press>
              );
            })}
          </View>

          {presetId === 'custom' && (
            <Animated.View entering={FadeInDown.duration(240)} style={{ gap: 18, paddingTop: 20 }}>
              <View style={styles.tabs} accessibilityRole="radiogroup">
                {(['length', 'parts'] as const).map((k) => (
                  <Press key={k} role="radio" selected={kind === k} feedback="tick" style={[styles.tab, kind === k && styles.tabOn]} onPress={() => setKind(k)}>
                    <Txt size="small" center>{t(k === 'length' ? 'byLength' : 'byParts')}</Txt>
                  </Press>
                ))}
              </View>
              {kind === 'length' ? (
                <View>
                  <TextInput
                    accessibilityLabel={t('lengthInput')}
                    value={text ?? formatDuration(seconds)}
                    onFocus={() => setText('')}
                    onChangeText={setText}
                    onBlur={commitText}
                    onSubmitEditing={commitText}
                    placeholder={formatDuration(seconds)}
                    placeholderTextColor={color.soft}
                    keyboardType="numbers-and-punctuation"
                    keyboardAppearance="dark"
                    returnKeyType="done"
                    maxLength={5}
                    style={styles.bigInput}
                  />
                  <Slider
                    style={{ height: 44 }}
                    accessibilityLabel={t('byLength')}
                    minimumValue={0}
                    maximumValue={LENGTH_STEPS.length - 1}
                    step={1}
                    value={nearestStep(seconds)}
                    minimumTrackTintColor={color.violet}
                    maximumTrackTintColor={color.line}
                    thumbTintColor={color.white}
                    onValueChange={(i) => {
                      const next = LENGTH_STEPS[Math.round(i)];
                      if (next === seconds || nearestStep(seconds) === Math.round(i)) return;
                      haptic.tick();
                      setText(null);
                      setSeconds(next);
                    }}
                  />
                </View>
              ) : (
                <View style={styles.stepper}>
                  <Press label={t('fewer')} feedback="tick" style={styles.round} disabled={parts <= Math.min(2, most)} onPress={() => setCount(parts - 1)}><Icon name="minus" /></Press>
                  <Txt size="display" center style={{ minWidth: 96 }} accessibilityLabel={`${t('partsInput')}: ${parts}`}>{parts}</Txt>
                  <Press label={t('more')} feedback="tick" style={styles.round} disabled={parts >= most} onPress={() => setCount(parts + 1)}><Icon name="plus" /></Press>
                </View>
              )}
            </Animated.View>
          )}
        </ScrollView>

        <View style={styles.bottom}>
          <CutStrip segments={segments} />
          <Animated.View key={segments.length} entering={FadeIn.duration(180)} accessibilityLiveRegion="polite">
            <Txt size="heading" center>{t('willCut', { n: segments.length })}</Txt>
          </Animated.View>
          <Button title={t('split')} onPress={start} disabled={segments.length < 2} />
          {!pro && <Txt size="small" soft center>{t('freeLeft', { n: remaining })}</Txt>}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: 12, paddingBottom: 20 },
  card: { minHeight: 64, borderRadius: 22, paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: color.fill, borderWidth: 1, borderColor: 'transparent' },
  cardOn: { borderColor: color.violet, backgroundColor: color.violetDim },
  proTag: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: color.violet },
  tabs: { flexDirection: 'row', backgroundColor: color.fill, borderRadius: 24, padding: 4 },
  tab: { flexGrow: 1, minHeight: 40, borderRadius: 20, justifyContent: 'center', paddingHorizontal: 10 },
  tabOn: { backgroundColor: 'rgba(255,255,255,0.16)' },
  bigInput: { color: color.white, fontFamily: font.thin, fontSize: 44, textAlign: 'center', height: 60, width: 180, alignSelf: 'center', borderBottomWidth: 1, borderColor: color.line, marginBottom: 12, padding: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, height: 116 },
  round: { width: 60, height: 60, borderRadius: 30, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
  bottom: { gap: 14, paddingTop: 14 },
});
