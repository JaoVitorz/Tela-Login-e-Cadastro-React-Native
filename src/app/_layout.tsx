import { router, Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { HeaderActions } from '@/components/HeaderActions';
import { AppThemeProvider, useAppTheme, useColors } from '@/theme/ThemeProvider';

export default function Layout() {
  return <AppThemeProvider><AppNavigation /></AppThemeProvider>;
}

function AppNavigation() {
  const { mode } = useAppTheme();
  const colors = useColors();
  const baseTheme = mode === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.action,
      background: colors.background,
      card: colors.surface,
      text: colors.textDark,
      border: colors.border,
      notification: colors.error,
    },
  };
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={mode === 'dark' ? 'light' : 'auto'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="event-new" />
        <Stack.Screen name="event-details" />
        <Stack.Screen
          name="perfil-usuario"
          options={{
            headerShown: true,
            title: 'Perfil',
            headerStyle: { backgroundColor: colors.brandPanel },
            headerTintColor: colors.white,
            headerBackVisible: false,
            headerLeft: () => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Voltar"
                style={styles.backButton}
                onPress={() => {
                  if (router.canGoBack()) router.back();
                  else router.replace('/(tabs)');
                }}
              >
                <ArrowLeft size={22} color={colors.white} />
              </Pressable>
            ),
            headerRight: () => <HeaderActions />,
          }}
        />
        <Stack.Screen name="seguranca" />
        <Stack.Screen name="faq" />
        <Stack.Screen name="politicas" />
        <Stack.Screen name="privacidade" />
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
