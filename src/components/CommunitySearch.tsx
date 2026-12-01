import React, { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, ArrowUpRight, FileText, Search, UserRound, X } from 'lucide-react-native';
import { router } from 'expo-router';
import { defineStyles, useColors } from '@/theme/ThemeProvider';
import { PostCard } from '@/components/HomeFeed';
import { directChatApi, type ChatUser } from '@/services/directChatApi';
import type { CommunityPost } from '@/types/posts';

type Interaction = Pick<CommunityPost, 'likes' | 'comentarios'>;
const localUserId = 'local-search-visitor';

async function searchPosts(text: string): Promise<CommunityPost[]> {
  const url = `http://127.0.0.1:8093/api/community/search?q=${encodeURIComponent(text)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Não foi possível buscar publicações. Confira se o serviço local do PI está rodando.');
  const { posts } = await response.json() as { posts: CommunityPost[] };
  if (posts.some(post => !Array.isArray(post.likes) || !Array.isArray(post.comentarios))) {
    throw new Error('Reinicie o serviço local do PI para carregar as publicações completas.');
  }
  return posts;
}

export function CommunitySearch({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [hits, setHits] = useState<CommunityPost[]>([]);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [usersPending, setUsersPending] = useState(false);
  const [usersError, setUsersError] = useState(false);
  const [selected, setSelected] = useState<CommunityPost | null>(null);
  const [interactions, setInteractions] = useState<Record<string, Interaction>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const busy = pending || usersPending;
  const ready = query.trim().length >= 2 && !busy;

  async function search() {
    if (!ready) return;
    const text = query.trim();
    setSubmitted(text);
    setHits([]);
    setUsers([]);
    setError('');
    setUsersError(false);
    setUsersPending(true);
    const people = directChatApi.users(text)
      .then(setUsers, () => setUsersError(true))
      .finally(() => setUsersPending(false));
    if (text.length < 3) return people;
    setPending(true);
    await Promise.all([
      people,
      searchPosts(text).then(setHits, (failure: unknown) => {
        setError(failure instanceof Error ? failure.message : 'Não foi possível buscar publicações.');
      }).finally(() => setPending(false)),
    ]);
  }

  function back() {
    if (selected) setSelected(null);
    else onClose();
  }

  function updateInteraction(post: CommunityPost, update: (current: Interaction) => Interaction) {
    setInteractions(current => ({
      ...current,
      [post._id]: update(current[post._id] ?? post),
    }));
  }

  return (
    <Modal visible onRequestClose={back} onShow={() => input.current?.focus()}>
      <View style={styles.screen} accessibilityViewIsModal>
        <View style={styles.header}>
          <View style={styles.bar}>
            <Pressable accessibilityRole="button" accessibilityLabel={selected ? 'Voltar aos resultados' : 'Voltar ao feed'} onPress={back} style={styles.icon}>
              <ArrowLeft size={22} color={colors.brandText} />
            </Pressable>
            {selected ? <Text accessibilityRole="header" style={styles.heading}>Publicação</Text> : (
              <View style={styles.field}>
                <Search size={19} color={colors.brandText} />
                <TextInput ref={input} autoFocus accessibilityLabel="Buscar na comunidade" value={query} onChangeText={setQuery}
                  placeholder="Buscar na comunidade" placeholderTextColor={colors.textLabel} returnKeyType="search"
                  maxLength={200} editable={!busy} onSubmitEditing={() => void search()} onKeyPress={event => {
                    if (event.nativeEvent.key === 'Escape') back();
                  }} style={styles.input} />
                {!!query && !busy && <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" style={styles.icon} onPress={() => {
                  setQuery(''); setSubmitted(''); setHits([]); setUsers([]); setError(''); setUsersError(false); input.current?.focus();
                }}><X size={17} color={colors.textLabel} /></Pressable>}
              </View>
            )}
            {!selected && <Pressable accessibilityRole="button" disabled={!ready} onPress={() => void search()} style={[styles.submit, !ready && styles.disabled]}>
              <Text style={styles.submitText}>Buscar</Text>
            </Pressable>}
          </View>
        </View>
        <ScrollView key={selected?._id ?? 'results'} keyboardShouldPersistTaps="handled"
          style={selected ? styles.detailBackground : undefined} contentContainerStyle={styles.body}>
          <View style={styles.content}>
            {selected ? (
              <>
                <Text style={styles.badge}>Base simulada do PI</Text>
                <PostCard
                  post={{ ...selected, ...interactions[selected._id] }}
                  userId={localUserId}
                  preview
                  liking={false}
                  commenting={false}
                  onLike={() => updateInteraction(selected, current => ({
                    ...current,
                    likes: current.likes.includes(localUserId)
                      ? current.likes.filter(id => id !== localUserId)
                      : [...current.likes, localUserId],
                  }))}
                  onComment={async texto => {
                    const data = new Date().toISOString();
                    updateInteraction(selected, current => ({
                      ...current,
                      comentarios: [...current.comentarios, {
                        _id: `${localUserId}-${data}-${current.comentarios.length}`,
                        userId: localUserId,
                        nome: 'Você',
                        texto,
                        data,
                      }],
                    }));
                    return true;
                  }}
                />
              </>
            ) : (
              <>
                {!submitted && <Text style={styles.description}>Busque pelo nome de uma pessoa ou pelo assunto de uma publicação.</Text>}
                {!!submitted && <View style={styles.results} accessibilityLiveRegion="polite">
                  <Text accessibilityRole="header" style={styles.heading}>Pessoas</Text>
                  {usersPending && <ActivityIndicator color={colors.action} accessibilityLabel="Buscando pessoas" />}
                  {usersError && <Text accessibilityRole="alert" style={styles.error}>Não foi possível buscar pessoas. Tente novamente.</Text>}
                  {!usersPending && !usersError && users.length === 0 && <Text style={styles.description}>Nenhuma pessoa encontrada.</Text>}
                  {users.map(user => {
                    const name = user.name || user.nome || 'Pessoa da comunidade';
                    return (
                      <Pressable key={user.id} accessibilityRole="link" accessibilityLabel={`Ver perfil de ${name}`}
                        style={({ pressed }) => [styles.result, pressed && styles.pressed]} onPress={() => {
                          onClose();
                          router.push({ pathname: '/perfil-usuario', params: { userId: user.id, nome: name } });
                        }}>
                        <View style={styles.resultIcon}><UserRound size={19} color={colors.brandText} /></View>
                        <Text style={[styles.resultCopy, styles.resultTitle]}>{name}</Text>
                        <ArrowUpRight size={17} color={colors.textLabel} />
                      </Pressable>
                    );
                  })}
                </View>}
                {submitted.length >= 3 && <Text style={styles.badge}>Base simulada do PI</Text>}
                {pending && <View accessibilityLiveRegion="polite" style={styles.status}>
                  <ActivityIndicator color={colors.action} /><Text style={styles.description}>Buscando publicações…</Text>
                </View>}
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                {!pending && !error && submitted.length >= 3 && <View accessibilityLiveRegion="polite" style={styles.results}>
                  <Text accessibilityRole="header" style={styles.heading}>Publicações para “{submitted}”</Text>
                  {hits.length === 0 && <Text style={styles.description}>Nenhuma publicação encontrada.</Text>}
                  {hits.map(hit => (
                    <Pressable key={hit._id} accessibilityRole="button" onPress={() => setSelected(hit)} style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
                      <View style={styles.resultIcon}><FileText size={19} color={colors.brandText} /></View>
                      <View style={styles.resultCopy}>
                        <Text style={styles.resultTitle}>{hit.titulo}</Text>
                        <Text numberOfLines={2} style={styles.description}>{hit.descricao}</Text>
                      </View>
                      <ArrowUpRight size={17} color={colors.textLabel} />
                    </Pressable>
                  ))}
                </View>}
              </>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const useStyles = defineStyles((colors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { borderBottomWidth: 1, borderBottomColor: colors.border, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 720, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  field: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.tone('#eef4ef', colors.tabsBackground), borderRadius: 23, paddingLeft: 14 },
  input: { flex: 1, minWidth: 0, minHeight: 44, paddingRight: 10, fontSize: 15, color: colors.textDark },
  submit: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, paddingHorizontal: 16, backgroundColor: colors.brandPanel },
  disabled: { opacity: 0.55 },
  submitText: { fontSize: 14, color: colors.white, fontWeight: '700' },
  body: { alignItems: 'center', padding: 16 },
  content: { width: '100%', maxWidth: 680, gap: 16 },
  badge: { alignSelf: 'flex-start', backgroundColor: colors.tone('#e7f4e9', colors.tabsBackground), color: colors.brandText, fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  results: { gap: 4 },
  heading: { color: colors.textDark, fontSize: 17, fontWeight: '800' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  pressed: { backgroundColor: colors.tone('#f2f7f3', colors.tabsBackground) },
  resultIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tone('#eaf4eb', colors.tabsBackground) },
  resultCopy: { flex: 1, gap: 3 },
  resultTitle: { color: colors.textDark, fontSize: 15, fontWeight: '700' },
  description: { color: colors.loginMuted, fontSize: 14, lineHeight: 21 },
  detailBackground: { backgroundColor: colors.tabsBackground },
  error: { color: colors.errorText, fontSize: 14, lineHeight: 21 },
}));
