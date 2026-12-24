import { router } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import { Linking, StyleSheet, View } from 'react-native';
import { config } from '../config';
import { isPreview } from '../native/cutter';
import { manageSubscription } from '../native/store';
import { useApp } from '../state';
import { Icon } from '../ui/icons';
import { Header, notify, Press, Screen, Txt } from '../ui/kit';
import { color } from '../ui/theme';

export default function Settings() {
  const { t, lang, setLang, pro } = useApp();

  const rate = async () => {
    if (isPreview) return notify(t('previewOnly'));
    const url = StoreReview.storeUrl();
    if (url) await Linking.openURL(`${url}${url.includes('?') ? '&' : '?'}action=write-review`).catch(() => {});
    else await StoreReview.requestReview().catch(() => {});
  };
  const contact = () => {
    if (isPreview) return notify(t('previewOnly'));
    Linking.openURL(`mailto:${config.contactEmail}?subject=Splity`).catch(() => notify(config.contactEmail));
  };

  const rows: [string, () => void][] = [
    [t(pro ? 'manageSub' : 'seePro'), () => {
      if (!pro) router.push('/pro');
      else if (isPreview) notify(t('previewOnly'));
      else manageSubscription();
    }],
    [t('rate'), rate],
    [t('contact'), contact],
    [t('privacy'), () => router.push('/privacy')],
  ];

  return (
    <Screen>
      <Header title={t('settings')} />
      <View style={[styles.row, { marginTop: 12 }]}>
        <Txt size="heading" style={{ flex: 1 }}>{t('language')}</Txt>
        <View style={styles.tabs} accessibilityRole="radiogroup">
          {(['fr', 'en'] as const).map((l) => (
            <Press key={l} role="radio" selected={lang === l} feedback="tick" style={[styles.tab, lang === l && styles.tabOn]} onPress={() => setLang(l)}>
              <Txt size="small" center>{l === 'fr' ? 'Français' : 'English'}</Txt>
            </Press>
          ))}
        </View>
      </View>
      {rows.map(([title, onPress]) => (
        <Press key={title} feedback="tick" onPress={onPress} style={styles.row}>
          <Txt size="heading" style={{ flex: 1 }}>{title}</Txt>
          <Icon name="next" size={18} tint={color.soft} />
        </Press>
      ))}
      {pro && <Txt soft style={{ marginTop: 20 }}>{t('proActive')}</Txt>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: color.line },
  tabs: { flexDirection: 'row', backgroundColor: color.fill, borderRadius: 22, padding: 4 },
  tab: { minHeight: 36, borderRadius: 18, justifyContent: 'center', paddingHorizontal: 14 },
  tabOn: { backgroundColor: color.violet },
});
