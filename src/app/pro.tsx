import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { config } from '../config';
import type { Key } from '../core/i18n';
import { isPreview } from '../native/cutter';
import { buy, loadPlans, restore } from '../native/store';
import type { Plan, PlanId } from '../native/types';
import { useApp } from '../state';
import { Icon } from '../ui/icons';
import { Button, haptic, Header, notify, Press, Screen, Txt } from '../ui/kit';
import { color } from '../ui/theme';

const benefits: Key[] = ['proUnlimited', 'proCustom', 'proHistory'];
const notes: Record<PlanId, Key> = { weekly: 'weeklyNote', yearly: 'yearlyNote', lifetime: 'lifetimeNote' };

export default function Pro() {
  const { t, setPro } = useApp();
  const [plans, setPlans] = useState<Plan[] | 'loading' | 'error'>('loading');
  const [chosen, setChosen] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setPlans('loading');
    loadPlans().then((list) => {
      setPlans(list.length ? list : 'error');
      setChosen((c) => (list.some((p) => p.id === c) ? c : list[0]?.id ?? c));
    }).catch(() => setPlans('error'));
  }, []);
  useEffect(load, [load]);

  const activate = () => {
    setPro(true);
    haptic.success();
    router.back();
  };

  const onBuy = async () => {
    setBusy(true);
    const result = await buy(chosen).catch(() => 'failed' as const);
    setBusy(false);
    if (result === 'pro') activate();
    if (result === 'pending') notify(t('buyPending'));
    if (result === 'failed') notify(t('buyError'));
  };

  const onRestore = async () => {
    setBusy(true);
    try {
      if (await restore()) activate();
      else notify(t('nothingToRestore'));
    } catch {
      notify(t('storeError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header close title="Splity Pro" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 16, paddingBottom: 16 }}>
        <Txt size="display" accessibilityRole="header">{t('proTitle')}</Txt>
        <View style={{ gap: 12, marginTop: 22, marginBottom: 28 }}>
          {benefits.map((b) => (
            <View key={b} style={styles.benefit}>
              <Icon name="check" size={20} tint={color.violet} stroke={1.8} />
              <Txt style={{ flex: 1 }}>{t(b)}</Txt>
            </View>
          ))}
        </View>

        {plans === 'loading' && <ActivityIndicator color={color.white} style={{ height: 120 }} />}
        {plans === 'error' && (
          <View style={{ gap: 14 }}>
            <Txt soft>{t('storeError')}</Txt>
            <Button title={t('retry')} kind="outline" onPress={load} />
          </View>
        )}
        {Array.isArray(plans) && (
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {plans.map((p) => (
              <Press key={p.id} role="radio" selected={chosen === p.id} feedback="tick" onPress={() => setChosen(p.id)} style={[styles.plan, chosen === p.id && styles.planOn]}>
                <View style={{ flex: 1 }}>
                  <Txt size="heading">{t(p.id)}</Txt>
                  <Txt size="small" soft>{t(notes[p.id])}</Txt>
                </View>
                <Txt size="heading">{p.price}</Txt>
              </Press>
            ))}
          </View>
        )}
        {chosen !== 'lifetime' && <Txt size="small" soft style={{ marginTop: 16 }}>{t('renewNote')}</Txt>}
      </ScrollView>

      <Button title={t(chosen === 'lifetime' ? 'buy' : 'subscribe')} onPress={onBuy} disabled={busy || !Array.isArray(plans)} />
      <Button title={t('restore')} kind="text" onPress={onRestore} disabled={busy} />
      <View style={styles.legal}>
        <Press feedback="none" onPress={() => (isPreview ? notify(t('previewOnly')) : void Linking.openURL(config.termsUrl))}><Txt size="small" soft>{t('terms')}</Txt></Press>
        <Press feedback="none" onPress={() => router.push('/privacy')}><Txt size="small" soft>{t('privacy')}</Txt></Press>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  benefit: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  plan: { minHeight: 72, borderRadius: 22, paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: color.fill, borderWidth: 1, borderColor: 'transparent' },
  planOn: { borderColor: color.violet, backgroundColor: color.violetDim },
  legal: { flexDirection: 'row', justifyContent: 'center', gap: 28 },
});
