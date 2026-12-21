import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { font, radius, useTheme } from '@/lib/theme';

export function Screen({
  children,
  scroll = true,
  padBottom = 24,
  edges = ['top'],
}: {
  children: ReactNode;
  scroll?: boolean;
  padBottom?: number;
  edges?: ('top' | 'bottom')[];
}) {
  const { c } = useTheme();
  const content = (
    <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: padBottom, gap: 16 }}>{children}</View>
  );
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled">{content}</ScrollView> : content}
    </SafeAreaView>
  );
}

type Variant = 'title' | 'h2' | 'body' | 'label' | 'caption';
const sizes: Record<Variant, { size: number; family: string; spacing?: number }> = {
  title: { size: 26, family: font.extrabold, spacing: -0.5 },
  h2: { size: 18, family: font.bold },
  body: { size: 15, family: font.regular },
  label: { size: 13, family: font.semibold },
  caption: { size: 12, family: font.medium },
};

export function T({
  v = 'body',
  color,
  style,
  ...rest
}: TextProps & { v?: Variant; color?: string }) {
  const { c } = useTheme();
  const s = sizes[v];
  return (
    <Text
      {...rest}
      style={[
        { fontSize: s.size, fontFamily: s.family, letterSpacing: s.spacing, color: color ?? (v === 'label' || v === 'caption' ? c.muted : c.text) },
        style,
      ]}
    />
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: radius.lg,
          padding: 16,
          shadowColor: '#1F1A1C',
          shadowOpacity: dark ? 0 : 0.06,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: dark ? 0 : 2,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Button({
  title,
  kind = 'primary',
  loading,
  style,
  ...rest
}: PressableProps & { title: string; kind?: 'primary' | 'dark' | 'soft' | 'plum'; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const bg = { primary: c.accent, dark: c.inverse, soft: c.soft, plum: c.plum }[kind];
  const fg = kind === 'soft' ? c.text : '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [
        { height: 54, borderRadius: radius.md, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed || rest.disabled ? 0.7 : 1 },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontFamily: font.bold, fontSize: 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...rest }: TextInputProps & { label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T v="label">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...rest}
        style={[
          {
            minHeight: 50,
            borderRadius: radius.md - 2,
            paddingHorizontal: 16,
            paddingVertical: rest.multiline ? 12 : 0,
            backgroundColor: c.surface,
            borderWidth: StyleSheet.hairlineWidth * 2,
            borderColor: c.line,
            color: c.text,
            fontFamily: font.regular,
            fontSize: 15,
            textAlignVertical: rest.multiline ? 'top' : 'center',
          },
          rest.style,
        ]}
      />
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        height: 38,
        paddingHorizontal: 16,
        borderRadius: radius.sm,
        justifyContent: 'center',
        backgroundColor: selected ? c.inverse : c.surface,
        borderWidth: selected ? 0 : 1,
        borderColor: c.line,
      }}>
      <Text style={{ color: selected ? '#FFFFFF' : c.text, fontFamily: selected ? font.bold : font.semibold, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ name, uri, size = 40, tone = 'accent' }: { name?: string | null; uri?: string | null; size?: number; tone?: 'accent' | 'plum' }) {
  const { c } = useTheme();
  const bg = tone === 'accent' ? c.accent : c.plum;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 3, borderColor: c.surface }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <Text style={{ color: '#FFFFFF', fontFamily: font.bold, fontSize: size * 0.38 }}>{(name ?? '?').trim().charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}

export function Row({ icon, label, right, onPress, danger, last }: { icon?: ReactNode; label: string; right?: ReactNode; onPress?: () => void; danger?: boolean; last?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderColor: c.line }}>
      {icon}
      <Text style={{ flex: 1, fontFamily: font.semibold, fontSize: 15, color: danger ? c.redText : c.text }}>{label}</Text>
      {right}
    </Pressable>
  );
}

export function Toggle({ value, onValueChange, label }: { value: boolean; onValueChange: (v: boolean) => void; label: string }) {
  const { c } = useTheme();
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: c.off, true: c.accent }}
      thumbColor="#FFFFFF"
    />
  );
}

export function IconBadge({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'plum' | 'amber' | 'red' | 'soft' }) {
  const { c } = useTheme();
  const bg = { accent: c.accentSoft, plum: c.plumSoft, amber: c.amberSoft, red: c.redSoft, soft: c.soft }[tone];
  return <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

export function Steps({ current, total = 3 }: { current: number; total?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Paso ${current} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < current ? c.accent : c.line }} />
      ))}
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
      <T v="label" style={{ textAlign: 'center' }}>{text}</T>
    </Card>
  );
}
