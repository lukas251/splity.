import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { formatDuration, formatSize } from '../core/format';
import { pickVideo } from '../native/cutter';
import { useApp } from '../state';
import { WholeRing } from '../ui/cuts';
import { Icon } from '../ui/icons';
import { Button, haptic, notify, Press, Screen, Txt } from '../ui/kit';
import { color } from '../ui/theme';

const RING = 248;
const DISC = 208;

export default function Home() {
  const { t, lang, video, setVideo } = useApp();
  const [importing, setImporting] = useState(false);

  const choose = async () => {
    if (importing) return;
    try {
      const picked = await pickVideo(() => setImporting(true));
      if (picked) {
        setVideo(picked);
        haptic.success();
      }
    } catch (e: any) {
      haptic.error();
      notify(t(e?.code === 'ERR_UNREADABLE' ? 'errRead' : 'errImport'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <Screen>
      <View style={styles.top}>
        <View style={styles.side} />
        <Txt size="display" center style={{ flex: 1 }} accessibilityRole="header">Splity</Txt>
        <Press label={t('settings')} feedback="none" style={styles.side} onPress={() => router.push('/settings')}>
          <Icon name="sliders" />
        </Press>
      </View>

      <View style={styles.center}>
        <Press label={video ? t('changeVideo') : t('chooseVideo')} onPress={choose} disabled={importing} style={styles.ring}>
          <WholeRing key={video?.uri ?? 'empty'} size={RING} tint={video ? color.violet : color.soft} />
          {video ? (
            <Animated.View key={video.uri} entering={ZoomIn.duration(320)} style={styles.disc}>
              <Image source={video.thumb} style={StyleSheet.absoluteFill} contentFit="cover" />
              {importing && <View style={styles.veil}><ActivityIndicator color={color.white} /></View>}
            </Animated.View>
          ) : (
            <View style={[styles.disc, { backgroundColor: color.violet }]}>
              {importing ? <ActivityIndicator color={color.white} size="large" /> : <Icon name="plus" size={84} stroke={0.45} />}
            </View>
          )}
        </Press>

        {video && !importing ? (
          <Animated.View entering={FadeIn.delay(120)} style={styles.facts}>
            <Txt size="title">{formatDuration(video.duration)}</Txt>
            <View style={styles.rule} />
            <Txt size="title">{formatSize(video.size, lang)}</Txt>
          </Animated.View>
        ) : (
          <Txt size="heading" center style={styles.caption}>{t(importing ? 'importing' : 'chooseVideo')}</Txt>
        )}
      </View>

      <View style={{ gap: 4 }}>
        {video && (
          <Animated.View entering={FadeIn}>
            <Button title={t('continue')} onPress={() => router.push('/split')} disabled={importing} />
            <Button title={t('changeVideo')} kind="text" onPress={choose} disabled={importing} />
          </Animated.View>
        )}
        <Button title={t('mySplits')} kind={video ? 'text' : 'outline'} onPress={() => router.push('/history')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingTop: 12, marginHorizontal: -10 },
  side: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center', borderRadius: RING / 2 },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 28, height: 40 },
  caption: { marginTop: 28, height: 40 },
  rule: { width: 1, height: 22, backgroundColor: color.line },
});
