import React, { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, ArrowUpRight, FileText, Search, X } from 'lucide-react-native';
import { colors } from '@/theme/colors';

type Hit = { _id: string; titulo: string; descricao: string };

export function CommunitySearch({ onClose }: { onClose: () => void }) {
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [selected, setSelected] = useState<Hit | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const ready = query.trim().length >= 3 && !pending;

  async function search() {
    if (!ready) return;
    const text = query.trim();
    setSubmitted(text);
    setHits([]);
    setError('');
    setPending(true);
    try {
      const url = `http://127.0.0.1:8093/api/community/search?q=${encodeURIComponent(text)}`;
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('Busca indisponível');
      const { posts } = await response.json() as { posts: Hit[] };
      setHits(posts);
    } catch {
      setError('Não foi possível buscar. Confira se o serviço local do PI está rodando e tente de novo.');
    } finally {
      setPending(false);
    }
  }

  function back() {
    if (selected) setSelected(null);
    else onClose();
  }

  return (
    <Modal visible onRequestClose={back} onShow={() => input.current?.focus()}>
      <View style={styles.screen} accessibilityViewIsModal>
        <View style={styles.header}>
          <View style={styles.bar}>
            <Pressable accessibilityRole="button" accessibilityLabel={selected ? 'Voltar aos resultados' : 'Voltar ao feed'} onPress={back} style={styles.icon}>
              <ArrowLeft size={22} color={colors.brandPanel} />
            </Pressable>
            {selected ? <Text accessibilityRole="header" style={styles.heading}>Publicação</Text> : (
              <View style={styles.field}>
                <Search size={19} color={colors.brandPanel} />
                <TextInput ref={input} autoFocus accessibilityLabel="Buscar na comunidade" value={query} onChangeText={setQuery}
                  placeholder="Buscar na comunidade" placeholderTextColor={colors.textLabel} returnKeyType="search"
                  maxLength={200} editable={!pending} onSubmitEditing={() => void search()} onKeyPress={event => {
                    if (event.nativeEvent.key === 'Escape') back();
                  }} style={styles.input} />
                {!!query && !pending && <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" style={styles.icon} onPress={() => {
                  setQuery(''); setSubmitted(''); setHits([]); setError(''); input.current?.focus();
                }}><X size={17} color={colors.textLabel} /></Pressable>}
              </View>
            )}
            {!selected && <Pressable accessibilityRole="button" disabled={!ready} onPress={() => void search()} style={[styles.submit, !ready && styles.disabled]}>
              <Text style={styles.submitText}>Buscar</Text>
            </Pressable>}
          </View>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <View style={styles.content}>
            <Text style={styles.badge}>Base simulada do PI</Text>
            {selected ? (
              <View style={styles.detail}>
                <Text accessibilityRole="header" style={styles.detailTitle}>{selected.titulo}</Text>
                <Text style={styles.description}>{selected.descricao}</Text>
              </View>
            ) : (
              <>
                {!submitted && <Text style={styles.description}>Digite uma dúvida para encontrar publicações sobre o assunto.</Text>}
                {pending && <View accessibilityLiveRegion="polite" style={styles.status}>
                  <ActivityIndicator color={colors.action} /><Text style={styles.description}>Buscando publicações…</Text>
                </View>}
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                {!pending && !error && !!submitted && <View accessibilityLiveRegion="polite" style={styles.results}>
                  <Text accessibilityRole="header" style={styles.heading}>Resultados para “{submitted}”</Text>
                  {hits.length === 0 && <Text style={styles.description}>Nenhuma publicação encontrada.</Text>}
                  {hits.map(hit => (
                    <Pressable key={hit._id} accessibilityRole="button" onPress={() => setSelected(hit)} style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
                      <View style={styles.resultIcon}><FileText size={19} color={colors.brandPanel} /></View>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { borderBottomWidth: 1, borderBottomColor: colors.border, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 720, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  field: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#eef4ef', borderRadius: 23, paddingLeft: 14 },
  input: { flex: 1, minWidth: 0, minHeight: 44, paddingRight: 10, fontSize: 15, color: colors.textDark },
  submit: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, paddingHorizontal: 16, backgroundColor: colors.brandPanel },
  disabled: { opacity: 0.55 },
  submitText: { fontSize: 14, color: colors.white, fontWeight: '700' },
  body: { alignItems: 'center', padding: 16 },
  content: { width: '100%', maxWidth: 680, gap: 16 },
  badge: { alignSelf: 'flex-start', backgroundColor: '#e7f4e9', color: colors.brandPanel, fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  results: { gap: 4 },
  heading: { color: colors.textDark, fontSize: 17, fontWeight: '800' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  pressed: { backgroundColor: '#f2f7f3' },
  resultIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eaf4eb' },
  resultCopy: { flex: 1, gap: 3 },
  resultTitle: { color: colors.textDark, fontSize: 15, fontWeight: '700' },
  description: { color: colors.loginMuted, fontSize: 14, lineHeight: 21 },
  detail: { gap: 10 },
  detailTitle: { color: colors.textDark, fontSize: 26, lineHeight: 31, fontWeight: '800' },
  error: { color: colors.errorText, fontSize: 14, lineHeight: 21 },
});
