import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { formatDuration } from '../../core/format';
import type { Clip } from '../../core/history';
import { clipUri, isPreview, openAppSettings, saveToPhotos } from '../../native/cutter';
import { useApp } from '../../state';
import { Icon } from '../../ui/icons';
import { Button, haptic, Header, notify, Press, Screen, Txt } from '../../ui/kit';
import { color } from '../../ui/theme';

export default function Result() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, splits, removeSplit } = useApp();
  const [saving, setSaving] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const split = splits.find((s) => s.id === id);
  if (!split) return <Redirect href="/" />;
  const n = split.clips.length;

  const saveAll = async () => {
    let done = 0;
    setSaving(0);
    try {
      await saveToPhotos(split.clips, (d) => { done = d; setSaving(d); });
      setSaved(true);
      haptic.success();
    } catch (e: any) {
      haptic.error();
      if (e?.code === 'ERR_PHOTOS_DENIED')
        notify(t('errPhotosTitle'), t('errPhotos'), [{ text: t('cancel'), style: 'cancel' }, { text: t('openSettings'), onPress: openAppSettings }]);
      else notify(t('errSave', { i: done, n }));
    } finally {
      setSaving(null);
    }
  };

  const share = (clip: Clip) => {
    if (isPreview) return notify(t('previewOnly'));
    Sharing.shareAsync(clipUri(clip.file)).catch(() => {});
  };

  const askDelete = () =>
    notify(t('deleteTitle'), t('deleteBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => removeSplit(split.id).then(() => router.back()) },
    ]);

  return (
    <Screen>
      <Header title={t('parts', { n })} />
      <FlatList
        data={split.clips}
        keyExtractor={(c) => c.file}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: 12 }}
        renderItem={({ item, index }) => {
          const name = t('part', { i: index + 1, n });
          return (
            <Animated.View entering={index < 8 ? FadeInDown.delay(index * 40).duration(260) : undefined} style={styles.row}>
              <Press
                label={`${t('preview')} ${name}`}
                style={styles.open}
                onPress={() => router.push({ pathname: '/player', params: { file: item.file, name } })}>
                <Image source={item.thumb ? clipUri(item.thumb) : null} style={styles.thumb} contentFit="cover" recyclingKey={item.file} />
                <View>
                  <Txt size="heading">{name}</Txt>
                  <Txt soft>{formatDuration(item.duration)}</Txt>
                </View>
              </Press>
              <Press label={`${t('share')} ${name}`} style={styles.share} onPress={() => share(item)}>
                <Icon name="share" size={18} />
                <Txt size="small">{t('share')}</Txt>
              </Press>
            </Animated.View>
          );
        }}
      />
      <View style={{ gap: 4, paddingTop: 12 }}>
        <Button
          title={saving !== null ? t('saving', { i: Math.min(saving + 1, n), n }) : t(saved ? 'saved' : 'saveAll')}
          onPress={saveAll}
          disabled={saving !== null || saved}
        />
        <Button title={t('delete')} kind="text" onPress={askDelete} disabled={saving !== null} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16 },
  thumb: { width: 62, height: 86, borderRadius: 14, backgroundColor: color.fill },
  share: { height: 44, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', gap: 6, alignItems: 'center', borderWidth: 1, borderColor: color.line },
});
