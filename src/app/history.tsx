import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { formatDuration } from '../core/format';
import { clipUri } from '../native/cutter';
import { useApp } from '../state';
import { Icon } from '../ui/icons';
import { Button, Header, Press, Screen, Txt, notify } from '../ui/kit';
import { color } from '../ui/theme';

export default function History() {
  const { t, lang, splits, pro, removeSplit } = useApp();
  const date = (ms: number) =>
    new Date(ms).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

  return (
    <Screen>
      <Header title={t('mySplits')} />
      <FlatList
        data={splits}
        keyExtractor={(s) => s.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: 12, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Txt size="title" center>{t('noSplits')}</Txt>
            <Txt soft center>{t('noSplitsBody')}</Txt>
          </View>
        }
        renderItem={({ item }) => {
          const thumb = item.clips[0]?.thumb;
          return (
            <View style={styles.row}>
              <Press label={`${t(item.presetId)}, ${t('parts', { n: item.clips.length })}, ${date(item.createdAt)}`} feedback="tick" style={styles.open} onPress={() => router.push(`/result/${item.id}`)}>
                <Image source={thumb ? clipUri(thumb) : null} style={styles.thumb} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Txt size="heading">{t(item.presetId)}</Txt>
                  <Txt soft>{t('parts', { n: item.clips.length })}, {formatDuration(item.duration)}</Txt>
                  <Txt size="small" soft>{date(item.createdAt)}</Txt>
                </View>
              </Press>
              <Press
                label={t('delete')}
                style={styles.remove}
                onPress={() =>
                  notify(t('deleteTitle'), t('deleteBody'), [
                    { text: t('cancel'), style: 'cancel' },
                    { text: t('delete'), style: 'destructive', onPress: () => void removeSplit(item.id) },
                  ])
                }>
                <Icon name="close" size={18} tint={color.soft} />
              </Press>
            </View>
          );
        }}
      />
      {!pro && (
        <View style={{ gap: 14, paddingTop: 12 }}>
          <Txt size="small" soft center>{t('historyFree')}</Txt>
          <Button title={t('seePro')} kind="outline" onPress={() => router.push('/pro')} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, justifyContent: 'center', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16 },
  thumb: { width: 62, height: 86, borderRadius: 14, backgroundColor: color.fill },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
});
