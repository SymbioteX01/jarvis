import { Tabs, usePathname, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientBackground, JarvisLogo } from '@/components';
import { Colors, FontFamilies, Radii, tactileSurface } from '@/theme';

const MOBILE_TABS = [
  { name: 'index', label: 'Today' },
  { name: 'plan', label: 'Plan' },
  { name: 'jarvis', label: 'JARVIS' },
  { name: 'tasks', label: 'Tasks' },
  { name: 'more', label: 'More' },
] as const;

const DESKTOP_NAV = [
  { label: 'Today', route: '/(tabs)' },
  { label: 'Calendar', route: '/(tabs)/plan' },
  { label: 'JARVIS', route: '/(tabs)/jarvis' },
  { label: 'Tasks', route: '/(tabs)/tasks' },
  { label: 'Goals', route: '/goals' },
  { label: 'Habits', route: '/habits' },
  { label: 'Timetable', route: '/timetable' },
  { label: 'Projects', route: '/projects' },
  { label: 'Analytics', route: '/analytics' },
  { label: 'Reminders', route: '/reminders' },
  { label: 'Settings', route: '/settings' },
] as const;

function MobileTabBar({ activeIndex }: { activeIndex: number }) {
  const router = useRouter();
  return (
    <View style={styles.tabBarOuter}>
      <View style={[styles.tabBar, tactileSurface(Colors.white, Colors.purple, Radii.card)]}>
        {MOBILE_TABS.map((tab, idx) => {
          const isFocused = activeIndex === idx;
          const targetRoute = tab.name === 'index' ? '/(tabs)' : `/(tabs)/${tab.name}`;
          return (
            <Pressable
              key={tab.name}
              onPress={() => router.push(targetRoute as never)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              style={[styles.tabItem, isFocused && styles.tabItemActive]}
            >
              <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const router = useRouter();
  const pathname = usePathname();

  if (isDesktop) {
    return (
      <GradientBackground>
        <SafeAreaView style={styles.desktopRoot}>
          <View style={styles.desktopRow}>
            <ScrollView style={styles.sidebar} contentContainerStyle={styles.sidebarContent}>
              <View style={styles.sidebarBrand}>
                <JarvisLogo size={44} />
                <Text style={styles.sidebarTitle}>JARVIS</Text>
              </View>
              {DESKTOP_NAV.map((item) => {
                const active =
                  (item.route === '/(tabs)' && (pathname === '/' || pathname === '/index')) ||
                  pathname === item.route.replace('/(tabs)', '');
                return (
                  <Pressable
                    key={item.route}
                    onPress={() => router.push(item.route as never)}
                    style={[
                      styles.sideBtn,
                      tactileSurface(
                        active ? Colors.primaryBg : Colors.secondaryBg,
                        active ? Colors.primaryBorder : Colors.secondaryBorder,
                        Radii.button
                      ),
                    ]}
                  >
                    <Text style={styles.sideBtnText}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={styles.desktopMain}>
              <Tabs screenOptions={{ headerShown: false }} tabBar={() => null}>
                <Tabs.Screen name="index" />
                <Tabs.Screen name="plan" />
                <Tabs.Screen name="jarvis" />
                <Tabs.Screen name="tasks" />
                <Tabs.Screen name="more" />
              </Tabs>
            </View>
          </View>
        </SafeAreaView>
      </GradientBackground>
    );
  }

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <MobileTabBar activeIndex={props.state.index} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="jarvis" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarOuter: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    paddingTop: 4,
    backgroundColor: Colors.bgBottom,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 4,
    padding: 5,
  },
  tabItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemActive: {
    backgroundColor: Colors.purple,
  },
  tabLabel: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 12,
    color: Colors.ink,
  },
  tabLabelActive: {
    color: Colors.inkInverse,
  },
  desktopRoot: {
    flex: 1,
  },
  desktopRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 20,
    padding: 16,
    maxWidth: 1320,
    width: '100%',
    alignSelf: 'center',
  },
  sidebar: {
    width: 196,
    flexGrow: 0,
  },
  sidebarContent: {
    gap: 8,
    paddingBottom: 24,
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  sidebarTitle: {
    fontFamily: FontFamilies.black,
    fontWeight: '900',
    fontSize: 22,
    color: Colors.ink,
  },
  sideBtn: {
    minHeight: 42,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  sideBtnText: {
    fontFamily: FontFamilies.extraBold,
    fontWeight: '800',
    fontSize: 14,
    color: Colors.ink,
  },
  desktopMain: {
    flex: 1,
    minWidth: 0,
  },
});
