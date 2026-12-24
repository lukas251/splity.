import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Icon } from './icons';
import { previewDialog } from '../native/preview';
import { useApp } from '../state';
import { color, font, GUTTER } from './theme';

const onPhone = Platform.OS !== 'web';
export const haptic = {
  tap: () => void (onPhone && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  tick: () => void (onPhone && Haptics.selectionAsync()),
  success: () => void (onPhone && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => void (onPhone && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

const sizes = {
  display: { fontFamily: font.thin, fontSize: 44, lineHeight: 52, letterSpacing: -0.5 },
  title: { fontFamily: font.thin, fontSize: 30, lineHeight: 37 },
  heading: { fontFamily: font.light, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: font.light, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.light, fontSize: 14, lineHeight: 20 },
};

export function Txt({ size = 'body', soft, center, style, ...rest }: TextProps & { size?: keyof typeof sizes; soft?: boolean; center?: boolean }) {
  return (
    <Text
      maxFontSizeMultiplier={1.35}
      {...rest}
      style={[{ color: soft ? color.soft : color.white, textAlign: center ? 'center' : 'left' }, sizes[size], style]}
    />
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Press({ children, onPress, style, label, disabled, selected, feedback = 'tap', role = 'button' }: {
  children: ReactNode; onPress: () => void; style?: StyleProp<ViewStyle>; label?: string;
  disabled?: boolean; selected?: boolean; feedback?: 'tap' | 'tick' | 'none'; role?: 'button' | 'radio';
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const spring = { damping: 18, stiffness: 320 };
  return (
    <AnimatedPressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ disabled, ...(role === 'radio' ? { checked: selected } : { selected }) }}
      disabled={disabled}
      hitSlop={6}
      onPressIn={() => { scale.value = withSpring(0.96, spring); }}
      onPressOut={() => { scale.value = withSpring(1, spring); }}
      onPress={() => {
        if (feedback !== 'none') haptic[feedback]();
        onPress();
      }}
      style={[style, animated]}>
      {children}
    </AnimatedPressable>
  );
}

export function Button({ title, onPress, kind = 'primary', disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'outline' | 'text'; disabled?: boolean }) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, kind === 'primary' && styles.primary, kind === 'outline' && styles.outline, kind === 'text' && styles.textButton, disabled && styles.disabled]}>
      <Txt size={kind === 'primary' ? 'heading' : 'body'} center soft={kind === 'text'} style={kind === 'primary' && { fontFamily: font.regular }}>
        {title}
      </Txt>
    </Press>
  );
}

export function Header({ title, close, right }: { title?: string; close?: boolean; right?: ReactNode }) {
  const { t } = useApp();
  return (
    <View style={styles.header}>
      <Press label={t(close ? 'close' : 'back')} feedback="none" style={styles.iconButton} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        <Icon name={close ? 'close' : 'back'} />
      </Press>
      <Txt size="heading" center numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">{title}</Txt>
      <View style={styles.iconButton}>{right}</View>
    </View>
  );
}

export function Screen({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: color.black, paddingTop: Math.max(inset.top, 12), paddingBottom: Math.max(inset.bottom, 20), paddingHorizontal: GUTTER }}>
      {children}
    </View>
  );
}

type AlertButton = { text: string; onPress?: () => void; style?: 'cancel' | 'destructive' };
export function notify(title: string, body?: string, buttons?: AlertButton[]) {
  if (onPhone) return Alert.alert(title, body, buttons, { userInterfaceStyle: 'dark' });
  previewDialog(title, body, buttons ?? [{ text: 'OK' }]);
}

const styles = StyleSheet.create({
  button: { minHeight: 60, borderRadius: 30, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: color.violet },
  outline: { borderWidth: 1, borderColor: color.line },
  textButton: { minHeight: 48 },
  disabled: { opacity: 0.4 },
  header: { flexDirection: 'row', alignItems: 'center', height: 52, marginHorizontal: -10 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
