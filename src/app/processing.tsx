import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatSize } from '../core/format';
import { cancelSplit, splitVideo } from '../native/cutter';
import { useApp } from '../state';
import { CutRing } from '../ui/cuts';
import { Button, haptic, notify, Screen, Txt } from '../ui/kit';

export default function Processing() {
  useKeepAwake();
  const { t, lang, job, setJob, setVideo, finishSplit } = useApp();
  const [at, setAt] = useState({ index: 0, progress: 0 });
  const started = useRef(false);

  useEffect(() => {
    if (!job || started.current) return;
    started.current = true;
    const { video, segments, presetId } = job;
    const id = Date.now().toString(36);
    splitVideo(video, id, segments, setAt)
      .then((clips) => {
        finishSplit({ id, createdAt: Date.now(), presetId, duration: video.duration, clips });
        haptic.success();
        router.dismissAll();
        router.push(`/result/${id}`);
        setVideo(null);
        setJob(null);
      })
      .catch((e) => {
        router.back();
        if (e?.code === 'ERR_CANCELLED') return;
        haptic.error();
        const body =
          e?.code === 'ERR_NO_SPACE' ? t('errSpace', { size: formatSize(video.size + 2e8, lang) })
          : e?.code === 'ERR_INTERRUPTED' ? t('errInterrupted')
          : t('errRead');
        notify(t('errorTitle'), body);
      });
  }, [job, finishSplit, lang, setJob, setVideo, t]);

  if (!job) return started.current ? null : <Redirect href="/" />;
  const { segments, video } = job;
  const part = segments[at.index];
  const done = (part.start + (part.end - part.start) * at.progress) / video.duration;

  return (
    <Screen>
      <View style={styles.center}>
        <View accessibilityRole="progressbar" accessibilityLabel={t('cutting')} accessibilityValue={{ min: 0, max: 100, now: Math.round(done * 100) }}>
          <CutRing size={280} segments={segments} progress={done} />
          <View style={styles.inside}>
            <Txt size="display" center style={styles.percent}>{Math.round(done * 100)}{lang === 'fr' ? ' ' : ''}%</Txt>
            <Txt soft center>{t('partProgress', { i: at.index + 1, n: segments.length })}</Txt>
          </View>
        </View>
        <Txt soft center style={{ marginTop: 32 }}>{t('keepOpen')}</Txt>
      </View>
      <Button title={t('cancel')} kind="outline" onPress={cancelSplit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  inside: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  percent: { fontSize: 60, lineHeight: 70, fontVariant: ['tabular-nums'] },
});
