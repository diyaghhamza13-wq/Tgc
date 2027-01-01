import { Redirect, Stack } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { SideMenu } from '../../components/wide';
import { useAuth } from '../../lib/auth';
import { colors } from '../../lib/theme';
import { useWide } from '../../lib/useWide';

/** Everything below requires an authenticated, active employee. */
export default function AppLayout() {
  const { session, me, loading } = useAuth();
  const wide = useWide();
  if (loading) return null;
  if (!session || !me) return <Redirect href="/(auth)/lab" />;
  // The tree keeps the same shape at every width, so resizing the window never resets a page.
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.bg }}>
      {wide ? <SideMenu key="menu" /> : null}
      <View key="pages" style={{ flex: 1, minWidth: 0 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </View>
    </View>
  );
}
