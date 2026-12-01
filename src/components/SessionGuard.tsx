import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, usePathname } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import { subscribeSession, tokenStorage } from '@/services/tokenStorage';
import { authApi, extractApiErrorMessage } from '@/services/api';
import { defineStyles, useColors } from '@/theme/ThemeProvider';

export function SessionGuard({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  const navigation = useNavigation('/');
  const pathname = usePathname();
  const [sessionActive, setSessionActive] = useState<boolean | null>(null);
  const [sessionError, setSessionError] = useState('');
  const [retry, setRetry] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      const checkSession = async () => {
        const token = await tokenStorage.getToken();
        if (!mounted) return;
        setSessionError('');
        if (!token) {
          setSessionActive(false);
          return;
        }
        try {
          await authApi.getSession();
          if (mounted && token === (await tokenStorage.getToken())) setSessionActive(true);
        } catch (error) {
          if (!mounted || token !== (await tokenStorage.getToken())) return;
          // Uma falha temporária de rede não desmonta formulários MFA nem
          // apaga códigos de recuperação que ainda estão sendo exibidos.
          setSessionActive((current) => (current === true ? true : false));
          setSessionError(extractApiErrorMessage(error));
        }
      };
      void checkSession();
      const unsubscribe = subscribeSession(() => {
        void checkSession();
      });
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') void checkSession();
      });
      if (Platform.OS === 'web') window.addEventListener('storage', checkSession);
      return () => {
        mounted = false;
        unsubscribe();
        subscription.remove();
        if (Platform.OS === 'web') window.removeEventListener('storage', checkSession);
      };
    }, [pathname, retry]),
  );

  if (sessionActive === null) {
    return (
      <View style={styles.page}>
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }
  if (!sessionActive) {
    return (
      <View style={styles.page}>
        <LogIn size={48} color={colors.brandText} />
        <Text accessibilityRole="header" style={styles.title}>
          Não existe uma sessão
        </Text>
        <Text style={styles.description}>
          {sessionError ||
            'Sua sessão terminou ou não é válida. Entre novamente para acessar sua conta.'}
        </Text>
        {!!sessionError && (
          <Pressable
            accessibilityRole="button"
            style={styles.button}
            onPress={() => setRetry((value) => value + 1)}
          >
            <Text style={styles.buttonText}>Tentar validar novamente</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar para o login"
          style={styles.button}
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'index' as never }] })}
        >
          <Text style={styles.buttonText}>Voltar para o login</Text>
        </Pressable>
      </View>
    );
  }
  return <>{children}</>;
}

const useStyles = defineStyles((colors) => StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 18,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.textDark, textAlign: 'center' },
  description: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.loginMuted,
    textAlign: 'center',
    maxWidth: 380,
  },
  button: {
    backgroundColor: colors.actionFill,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 15,
    marginTop: 8,
  },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));
