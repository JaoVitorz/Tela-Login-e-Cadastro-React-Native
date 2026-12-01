import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, Menu, MessageCircle, Search } from 'lucide-react-native';
import { startNotifications, useNotifications } from '@/services/notificationStore';
import { defineStyles, useColors } from '@/theme/ThemeProvider';
import { CommunitySearch } from '@/components/CommunitySearch';

function Action({ icon: Icon, count, label, onPress }: { icon: typeof Bell; count: number; label: string; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress} style={styles.button}>
    <Icon size={22} color={colors.white} />
    {count > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text></View>}
  </Pressable>;
}

export function HeaderActions({ search = false, onOpenAccountMenu }: { search?: boolean; onOpenAccountMenu?: () => void }) {
  const styles = useStyles();
  const [searchOpen, setSearchOpen] = useState(false);
  const showSearch = search && __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const notifications = useNotifications();
  useEffect(() => { let stop: (() => void) | undefined; void startNotifications().then((cleanup) => { stop = cleanup; }); return () => stop?.(); }, []);
  const unreadNotifications = notifications.filter((item) => !item.read).length;
  const unreadMessages = notifications.filter((item) => !item.read && item.kind === 'message').length;
  return <View style={styles.actions}>
    {showSearch && <Action icon={Search} count={0} label="Buscar na comunidade" onPress={() => setSearchOpen(true)} />}
    {searchOpen && <CommunitySearch onClose={() => setSearchOpen(false)} />}
    <Action icon={Bell} count={unreadNotifications} label="Notificações" onPress={() => router.push('/(tabs)/notificacoes' as never)} />
    <Action icon={MessageCircle} count={unreadMessages} label="Mensagens" onPress={() => router.push('/(tabs)/chat' as never)} />
    {onOpenAccountMenu && <Action icon={Menu} count={0} label="Abrir menu da conta" onPress={onOpenAccountMenu} />}
  </View>;
}

const useStyles = defineStyles((colors) => StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', marginRight: 4 },
  button: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  badge: { position: 'absolute', top: 1, right: 0, minWidth: 17, height: 17, paddingHorizontal: 3, borderRadius: 9, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.brandPanel },
  badgeText: { color: colors.white, fontSize: 9, fontWeight: '800' },
}));
