import { usePathname, useRouter } from 'expo-router';
import { Bell, ChartColumn, ClipboardList, Factory, House, ListChecks, Plus, Settings, ShieldCheck, Truck } from 'lucide-react-native';
import React from 'react';
import { Pressable, type PressableStateCallbackType, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { colors, radius } from '../lib/theme';
import { useWide } from '../lib/useWide';
import { LogoMark } from './brand';
import { Avatar, Button } from './ui';

/** react-native-web adds `hovered` to the Pressable state. */
export const isHovered = (s: PressableStateCallbackType) => (s as { hovered?: boolean }).hovered === true;

/** Side menu for computer-sized windows. */
export function SideMenu() {
  const { t } = useI18n();
  const { me, can, unread } = useAuth();
  const router = useRouter();
  const path = usePathname();
  if (!me) return null;

  const go = (href: string) => {
    if (path === href) return;
    // Close the pages opened on top first, so that going round the menu does not pile them up.
    if (router.canDismiss()) router.dismissAll();
    router.navigate(href as never);
  };
  const items = [
    { href: '/', label: t('tab.home'), icon: House, show: true },
    { href: '/cases', label: t('tab.cases'), icon: ClipboardList, show: true, also: '/case/' },
    { href: '/tasks', label: t('tasks.title'), icon: ListChecks, show: true },
    { href: '/board', label: t('board.title'), icon: Factory, show: true },
    { href: '/qc', label: t('dash.qc'), icon: ShieldCheck, show: can('qc.perform') || can('cases.view_all') },
    { href: '/delivery', label: t('dash.delivery'), icon: Truck, show: can('delivery.manage') || can('cases.view_all') },
    { href: '/reports', label: t('tab.reports'), icon: ChartColumn, show: true },
    { href: '/notifications', label: t('n.title'), icon: Bell, show: true, badge: unread },
    { href: '/settings', label: t('tab.settings'), icon: Settings, show: true, also: '/admin/' },
  ].filter((i) => i.show);

  return (
    <View style={styles.menu}>
      <View style={styles.brand}>
        <LogoMark size={34} />
        <View style={{ flex: 1 }}>
          <Text style={styles.brandText} numberOfLines={1}>{me.lab.name}</Text>
          <Text style={styles.small} numberOfLines={1}>{me.lab.code}</Text>
        </View>
      </View>
      {can('cases.create') ? (
        <Button small title={t('tab.new')} icon={<Plus color="#1A1206" size={18} />} onPress={() => go('/new')} style={{ marginBottom: 14 }} />
      ) : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 2 }}>
        {items.map(({ icon: Icon, ...i }) => {
          const on = path === i.href || (!!i.also && path.startsWith(i.also));
          return (
            <Pressable
              key={i.href}
              onPress={() => go(i.href)}
              style={(s) => [styles.item, isHovered(s) && styles.itemHover, on && styles.itemOn]}
              accessibilityRole="link"
              accessibilityState={{ selected: on }}
            >
              <Icon color={on ? colors.gold : colors.muted} size={20} strokeWidth={1.8} />
              <Text style={[styles.itemText, on && { color: colors.gold, fontWeight: '700' }]} numberOfLines={1}>{i.label}</Text>
              {i.badge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{i.badge > 99 ? '99+' : i.badge}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable onPress={() => go('/profile')} style={(s) => [styles.user, isHovered(s) && styles.itemHover]} accessibilityRole="link" accessibilityLabel={t('set.profile')}>
        <Avatar name={me.full_name} path={me.avatar_path} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={styles.userName} numberOfLines={1}>{me.full_name}</Text>
          <Text style={styles.small} numberOfLines={1}>{me.role.name}</Text>
        </View>
      </Pressable>
    </View>
  );
}

/** Lays its children out side by side on computers; a plain list on phones. */
export function Grid({ children, min = 380, gap = 14 }: { children: React.ReactNode; min?: number; gap?: number }) {
  const wide = useWide();
  const items = React.Children.toArray(children);
  if (!wide) return <>{items}</>;
  const grid = { display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap } as object;
  return (
    <View style={grid}>
      {items.map((c, i) => (
        <View key={i} style={{ minWidth: 0 }}>{c}</View>
      ))}
    </View>
  );
}

/** Two columns on computers; on phones the children keep their written order. `aside` lists the keys that go in the second column. */
export function Columns({ children, aside }: { children: React.ReactNode; aside: string[] }) {
  const wide = useWide();
  const items = React.Children.toArray(children);
  if (!wide) return <>{items}</>;
  const inAside = (c: React.ReactNode) => React.isValidElement(c) && aside.some((k) => c.key === `.$${k}`);
  return (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
      <View style={styles.main}>{items.filter((c) => !inAside(c))}</View>
      <View style={styles.aside}>{items.filter(inAside)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  menu: { width: 236, padding: 14, backgroundColor: colors.bg2, borderEndWidth: 1, borderEndColor: colors.border },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, paddingTop: 4, paddingBottom: 18 },
  brandText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  small: { color: colors.muted, fontSize: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.sm },
  itemHover: { backgroundColor: 'rgba(255,255,255,0.05)' },
  itemOn: { backgroundColor: colors.goldDim },
  itemText: { color: colors.text, fontSize: 15, flex: 1 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  user: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: radius.sm, marginTop: 10 },
  userName: { color: colors.white, fontSize: 14, fontWeight: '700' },
  main: { flex: 3, minWidth: 0, gap: 14 },
  aside: { flex: 2, minWidth: 0, gap: 14 },
});
