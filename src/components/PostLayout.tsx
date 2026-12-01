import React, { type ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { defineStyles } from '@/theme/ThemeProvider';
import type { CommunityPost } from '@/types/posts';

export function PostLayout({
  post,
  header,
  children,
}: {
  post: Pick<CommunityPost, 'titulo' | 'descricao' | 'imagem'>;
  header?: ReactNode;
  children?: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      {header}
      <Text style={styles.title}>{post.titulo}</Text>
      {!!post.descricao && <Text style={styles.description}>{post.descricao}</Text>}
      {!!post.imagem?.url && (
        <Image source={{ uri: post.imagem.url }} style={styles.image} resizeMode="cover" />
      )}
      {children}
    </View>
  );
}

const useStyles = defineStyles((colors) => StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12, elevation: 2 },
  title: { color: colors.textDark, fontSize: 17, fontWeight: '800' },
  description: { color: colors.loginMuted, lineHeight: 20, fontSize: 14 },
  image: { width: '100%', height: 250, borderRadius: 10 },
}));
