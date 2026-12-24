import { ScrollView } from 'react-native';
import { useApp } from '../state';
import { Header, Screen, Txt } from '../ui/kit';

export default function Privacy() {
  const { t } = useApp();
  return (
    <Screen>
      <Header title={t('privacy')} close />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 20 }}>
        <Txt style={{ fontSize: 17, lineHeight: 27 }}>{t('privacyBody')}</Txt>
      </ScrollView>
    </Screen>
  );
}
