import React, { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChevronDown, ChevronUp, Heart, ImagePlus, MessageCircle, PawPrint, Pencil, Trash2, X } from 'lucide-react-native';
import { postsApi, getPostsErrorMessage } from '@/services/postsApi';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { PostLayout } from '@/components/PostLayout';
import { defineStyles, useColors } from '@/theme/ThemeProvider';
import type { CommunityPost, PostCategory, PostComment, PostImageUpload } from '@/types/posts';

const PAGE_SIZE = 10;
const categories: Array<{ value: PostCategory; label: string }> = [
  { value: 'outros', label: 'Geral' },
  { value: 'foto', label: 'Foto' },
  { value: 'adocao', label: 'Adoção' },
  { value: 'perdido', label: 'Perdido' },
  { value: 'encontrado', label: 'Encontrado' },
  { value: 'dica', label: 'Dica' },
  { value: 'evento', label: 'Evento' },
];

function showError(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert('Não foi possível concluir', message);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function formatCommentAge(value: string, now: number) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return 'Agora mesmo';

  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days >= 365) {
    const years = Math.floor(days / 365);
    return `Há ${years} ${years === 1 ? 'ano' : 'anos'}`;
  }
  if (days >= 30) {
    const months = Math.floor(days / 30);
    return `Há ${months} ${months === 1 ? 'mês' : 'meses'}`;
  }
  if (days) return `Há ${days} ${days === 1 ? 'dia' : 'dias'}`;
  if (hours) return `Há ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
  return `Há ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
}

function openAuthorProfile(authorId: string, currentUserId: string | null, name?: string) {
  if (authorId === currentUserId) router.push('/(tabs)/perfil-profissional');
  else router.push({
    pathname: '/perfil-usuario',
    params: { userId: authorId, nome: name?.trim() || undefined },
  });
}

type CommentRowProps = {
  comment: PostComment;
  userId: string | null;
  preview: boolean;
  now: number;
  onLike?: (commentId: string, liked: boolean) => Promise<void>;
};

function CommentRow({ comment, userId, preview, now, onLike }: CommentRowProps) {
  const colors = useColors();
  const styles = useStyles();
  const [saving, setSaving] = useState(false);
  const authorId = preview ? undefined : comment.userId?.trim();
  const name = comment.nome?.trim() || 'Usuário';
  const age = formatCommentAge(comment.data, now);
  const likes = comment.likes;
  const liked = !!userId && !!likes?.includes(userId);

  async function changeLike() {
    if (!onLike || saving) return;
    setSaving(true);
    try {
      await onLike(comment._id, !liked);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.comment}>
      <View style={styles.commentBody}>
        <Pressable
          accessibilityRole={authorId ? 'link' : undefined}
          accessibilityLabel={authorId ? `Ver perfil de ${name}` : undefined}
          disabled={!authorId}
          onPress={() => { if (authorId) openAuthorProfile(authorId, userId, name); }}
          style={styles.commentAuthorLink}
        >
          <ProfileAvatar userId={authorId} currentUserId={userId} style={[styles.avatar, styles.commentAvatar]}>
            <Text style={styles.commentInitial}>{name.charAt(0).toUpperCase()}</Text>
          </ProfileAvatar>
          <View style={styles.commentAuthorCopy}>
            <Text style={styles.commentAuthor}>{name}</Text>
            {!!age && <Text style={styles.commentAge}>{age}</Text>}
          </View>
        </Pressable>
        <Text style={styles.commentText}>{comment.texto}</Text>
      </View>
      {onLike && userId && comment._id && Array.isArray(likes) && (
        <Pressable
          accessibilityRole="togglebutton"
          accessibilityLabel={liked ? 'Descurtir comentário' : 'Curtir comentário'}
          accessibilityState={{ checked: liked, disabled: saving }}
          disabled={saving}
          onPress={() => void changeLike()}
          style={styles.commentLike}
        >
          <Heart size={17} color={liked ? colors.tone('#df4d62', "#ff899b") : colors.loginMuted} fill={liked ? colors.tone('#df4d62', "#ff899b") : 'none'} />
          <Text style={[styles.actionText, liked && styles.likedText]}>{likes.length}</Text>
        </Pressable>
      )}
    </View>
  );
}

function CommentComposer({ label, draft, onChange, submitting, onSubmit }: {
  label: string;
  draft: string;
  onChange: (value: string) => void;
  submitting: boolean;
  onSubmit: (text: string) => Promise<boolean>;
}) {
  const colors = useColors();
  const styles = useStyles();
  const text = draft.trim();

  async function submit() {
    if (text && !submitting && await onSubmit(text)) onChange('');
  }

  return (
    <View style={styles.commentComposer}>
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        style={styles.commentInput}
        value={draft}
        onChangeText={onChange}
        editable={!submitting}
        maxLength={500}
        multiline
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enviar"
        disabled={!text || submitting}
        onPress={() => void submit()}
        style={styles.sendButton}
      >
        {submitting
          ? <ActivityIndicator size="small" color={colors.white} />
          : <Text style={styles.sendText}>Enviar</Text>}
      </Pressable>
    </View>
  );
}

function CommentThread({ replies, submitting, onReply, ...row }: CommentRowProps & {
  replies: PostComment[];
  submitting: boolean;
  onReply?: (text: string) => Promise<boolean>;
}) {
  const colors = useColors();
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState('');
  const count = replies.length;
  const toggleLabel = `${expanded ? 'Ocultar' : 'Ver'} ${count} ${count === 1 ? 'resposta' : 'respostas'}`;
  const ExpandIcon = expanded ? ChevronUp : ChevronDown;

  async function submitReply(text: string) {
    if (!onReply || !await onReply(text)) return false;
    setReplying(false);
    setExpanded(true);
    return true;
  }

  return (
    <View style={styles.commentThread}>
      <CommentRow {...row} />
      {(!!onReply || count > 0) && (
        <View style={styles.threadActions}>
          {!!onReply && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={replying ? 'Cancelar resposta' : `Responder a ${row.comment.nome?.trim() || 'Usuário'}`}
              accessibilityState={{ expanded: replying }}
              disabled={submitting}
              onPress={() => setReplying(!replying)}
              style={styles.threadButton}
            >
              <Text style={styles.threadButtonText}>{replying ? 'Cancelar' : 'Responder'}</Text>
            </Pressable>
          )}
          {count > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={toggleLabel}
              accessibilityState={{ expanded }}
              onPress={() => setExpanded(!expanded)}
              style={styles.threadButton}
            >
              <ExpandIcon size={15} color={colors.action} />
              <Text style={styles.threadButtonText}>{toggleLabel}</Text>
            </Pressable>
          )}
        </View>
      )}
      {(replying || (expanded && count > 0)) && (
        <View style={styles.threadReplies}>
          {expanded && replies.map((reply) => <CommentRow key={reply._id} {...row} comment={reply} />)}
          {replying && (
            <CommentComposer
              label="Escreva uma resposta..."
              draft={draft}
              onChange={setDraft}
              submitting={submitting}
              onSubmit={submitReply}
            />
          )}
        </View>
      )}
    </View>
  );
}

function groupCommentThreads(comments: PostComment[]) {
  const threads = new Map<string, PostComment[]>();
  for (const comment of comments) {
    if (comment._id && !comment.parentId) threads.set(comment._id, []);
  }
  const roots = comments.filter((comment) => {
    const replies = comment.parentId ? threads.get(comment.parentId) : undefined;
    if (replies) replies.push(comment);
    return !replies;
  });
  return roots.map((comment) => ({ comment, replies: threads.get(comment._id) ?? [] }));
}

export function PostCard({
  post,
  userId,
  liking,
  commenting,
  onLike,
  onComment,
  onCommentLike,
  onEdit,
  onDelete,
  preview = false,
}: {
  post: CommunityPost;
  userId: string | null;
  liking: boolean;
  commenting: boolean;
  onLike: () => void;
  onComment: (text: string, parentId?: string) => Promise<boolean>;
  onCommentLike?: (commentId: string, liked: boolean) => Promise<void>;
  onEdit?: () => void;
  onDelete?: () => void;
  preview?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  const [commentsOpen, setCommentsOpen] = useState(preview);
  const [commentText, setCommentText] = useState('');
  const [commentClock, setCommentClock] = useState(Date.now());
  const hasComments = post.comentarios.length > 0;

  useEffect(() => {
    if (!commentsOpen || !hasComments) return;
    setCommentClock(Date.now());
    const timer = setInterval(() => setCommentClock(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [commentsOpen, hasComments]);
  const liked = !!userId && post.likes.some((id) => String(id) === String(userId));
  const category = categories.find((item) => item.value === post.categoria);

  const header = (
    <View style={styles.postHeader}>
      <Pressable
        accessibilityRole={preview ? undefined : 'link'}
        accessibilityLabel={preview ? undefined : `Ver perfil de ${post.autor?.nome || 'Usuário'}`}
        disabled={preview || !post.autor?.userId}
        onPress={() => openAuthorProfile(String(post.autor.userId), userId, post.autor.nome)}
        style={styles.authorLink}
      >
        <ProfileAvatar userId={preview ? undefined : post.autor?.userId} currentUserId={userId} style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(post.autor?.nome || 'U').trim().charAt(0).toUpperCase()}
          </Text>
        </ProfileAvatar>
        <View style={styles.authorInfo}>
          <Text style={styles.author}>{post.autor?.nome || 'Usuário'}</Text>
          <Text style={styles.date}>{formatDate(post.createdAt)}</Text>
        </View>
      </Pressable>
      {category && post.categoria !== 'outros' ? (
        <View style={styles.tag}>
          <Text style={styles.tagText}>{category.label}</Text>
        </View>
      ) : null}
      {onEdit && onDelete && userId && String(post.autor?.userId) === String(userId) ? (
        <View style={styles.ownerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Editar publicação"
            onPress={onEdit}
          >
            <Pencil size={18} color={colors.textMuted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Excluir publicação"
            onPress={onDelete}
          >
            <Trash2 size={18} color={colors.error} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  return (
    <PostLayout post={post} header={header}>
      <View style={styles.counts}>
        <Text style={styles.countText}>
          {post.likes.length} {post.likes.length === 1 ? 'curtida' : 'curtidas'}
        </Text>
        <Text style={styles.countText}>
          {post.comentarios.length} {post.comentarios.length === 1 ? 'comentário' : 'comentários'}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={liked ? 'Descurtir publicação' : 'Curtir publicação'}
          disabled={liking}
          onPress={onLike}
          style={styles.action}
        >
          {liking ? (
            <ActivityIndicator size="small" color={colors.action} />
          ) : (
            <Heart
              size={19}
              color={liked ? colors.tone('#df4d62', "#ff899b") : colors.loginMuted}
              fill={liked ? colors.tone('#df4d62', "#ff899b") : 'transparent'}
            />
          )}
          <Text style={[styles.actionText, liked && styles.likedText]}>
            {liked ? 'Curtido' : 'Curtir'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setCommentsOpen((current) => !current)}
          style={styles.action}
        >
          <MessageCircle size={19} color={colors.loginMuted} />
          <Text style={styles.actionText}>{commentsOpen && preview ? 'Ocultar comentários' : 'Comentar'}</Text>
        </Pressable>
      </View>

      {commentsOpen && (
        <View style={styles.comments}>
          {post.comentarios.length === 0 ? (
            <Text style={styles.emptyComments}>Seja o primeiro a comentar.</Text>
          ) : (
            groupCommentThreads(post.comentarios).map(({ comment, replies }, index) => (
              <CommentThread
                key={comment._id || `${post._id}-${index}`}
                comment={comment}
                userId={userId}
                preview={preview}
                now={commentClock}
                onLike={onCommentLike}
                replies={replies}
                submitting={commenting}
                onReply={!preview && userId && comment._id && comment.parentId === null
                  ? (text) => onComment(text, comment._id)
                  : undefined}
              />
            ))
          )}
          <CommentComposer
            label="Escreva um comentário..."
            draft={commentText}
            onChange={setCommentText}
            submitting={commenting}
            onSubmit={onComment}
          />
        </View>
      )}
    </PostLayout>
  );
}

export function HomeFeed({ authorName, userId }: { authorName: string; userId: string | null }) {
  const colors = useColors();
  const styles = useStyles();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PostCategory>('outros');
  const [photo, setPhoto] = useState<PostImageUpload | null>(null);
  const [composeError, setComposeError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [commentingId, setCommentingId] = useState<string | null>(null);

  const loadPosts = useCallback(async (nextPage = 1) => {
    nextPage === 1 ? setLoading(true) : setLoadingMore(true);
    if (nextPage === 1) setError('');
    try {
      const response = await postsApi.list(nextPage, PAGE_SIZE);
      setPosts((current) =>
        nextPage === 1
          ? response.data
          : [
              ...current,
              ...response.data.filter(
                (item) => !current.some((existing) => existing._id === item._id),
              ),
            ],
      );
      setPage(nextPage);
      setHasMore(nextPage < response.pagination.pages);
    } catch (loadError) {
      setError(getPostsErrorMessage(loadError));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPosts();
    }, [loadPosts]),
  );

  async function pickPhoto() {
    if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setComposeError('Autorize o acesso às fotos para anexar uma imagem.');
        return;
      }
    }
    const selection = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (selection.canceled) return;
    const asset = selection.assets[0];
    const mimeType = asset.mimeType || 'image/jpeg';
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(mimeType)) {
      setComposeError('Use uma imagem JPG, PNG, GIF ou WebP.');
      return;
    }
    if (asset.fileSize && asset.fileSize > 20 * 1024 * 1024) {
      setComposeError('A imagem deve ter no máximo 20 MB.');
      return;
    }
    setPhoto({
      uri: asset.uri,
      name: asset.fileName || `publicacao-${Date.now()}.jpg`,
      type: mimeType,
      file: asset.file || undefined,
    });
    setComposeError('');
  }

  function openNewPost() {
    setEditingPost(null);
    setTitle('');
    setDescription('');
    setCategory('outros');
    setPhoto(null);
    setComposeError('');
    setComposerOpen(true);
  }

  function openEditPost(post: CommunityPost) {
    setEditingPost(post);
    setTitle(post.titulo);
    setDescription(post.descricao || '');
    setCategory(post.categoria || 'outros');
    setPhoto(null);
    setComposeError('');
    setComposerOpen(true);
  }

  async function publish() {
    if (!title.trim()) {
      setComposeError('Dê um título à publicação.');
      return;
    }
    setPublishing(true);
    setComposeError('');
    try {
      const fields = {
        titulo: title.trim(),
        descricao: description.trim(),
        categoria: category,
        ...(photo ? { imagem: photo } : {}),
      };
      if (editingPost) {
        await postsApi.update(editingPost._id, fields);
      } else {
        await postsApi.create({ ...fields, autorNome: authorName });
      }
      setTitle('');
      setDescription('');
      setCategory('outros');
      setPhoto(null);
      setEditingPost(null);
      setComposerOpen(false);
      await loadPosts();
    } catch (publishError) {
      setComposeError(getPostsErrorMessage(publishError));
    } finally {
      setPublishing(false);
    }
  }

  async function deletePost(post: CommunityPost) {
    try {
      await postsApi.delete(post._id);
      setPosts((current) => current.filter((item) => item._id !== post._id));
    } catch (deleteError) {
      showError(getPostsErrorMessage(deleteError));
    }
  }

  function confirmDelete(post: CommunityPost) {
    const message = `Excluir “${post.titulo}”? Esta ação não pode ser desfeita.`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void deletePost(post);
      return;
    }
    Alert.alert('Excluir publicação', message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => void deletePost(post) },
    ]);
  }

  async function toggleLike(post: CommunityPost) {
    if (likingId) return;
    setLikingId(post._id);
    try {
      const result = await postsApi.toggleLike(post._id);
      if (!userId) {
        await loadPosts();
      } else {
        setPosts((current) =>
          current.map((item) =>
            item._id === post._id
              ? {
                  ...item,
                  likes: result.liked
                    ? [...item.likes.filter((id) => String(id) !== userId), userId]
                    : item.likes.filter((id) => String(id) !== userId),
                }
              : item,
          ),
        );
      }
    } catch (likeError) {
      showError(getPostsErrorMessage(likeError));
    } finally {
      setLikingId(null);
    }
  }

  async function setCommentLike(postId: string, commentId: string, liked: boolean) {
    try {
      const likes = await postsApi.setCommentLike(postId, commentId, liked);
      setPosts((current) => current.map((post) => post._id === postId
        ? { ...post, comentarios: post.comentarios.map((comment) => comment._id === commentId
          ? { ...comment, likes }
          : comment) }
        : post));
    } catch (error) {
      showError(getPostsErrorMessage(error));
    }
  }

  async function addComment(postId: string, text: string, parentId?: string): Promise<boolean> {
    if (commentingId) return false;
    setCommentingId(postId);
    try {
      const comment = await postsApi.addComment(postId, text, authorName, parentId);
      setPosts((current) =>
        current.map((item) =>
          item._id === postId ? { ...item, comentarios: [...item.comentarios, comment] } : item,
        ),
      );
      return true;
    } catch (commentError) {
      showError(getPostsErrorMessage(commentError));
      return false;
    } finally {
      setCommentingId(null);
    }
  }

  return (
    <View style={styles.feed}>
      <Pressable accessibilityRole="button" onPress={openNewPost} style={styles.createCard}>
        <ProfileAvatar userId={userId} currentUserId={userId} style={styles.createAvatar}>
          <PawPrint size={20} color={colors.white} />
        </ProfileAvatar>
        <Text style={styles.createText}>Compartilhe algo com a comunidade...</Text>
        <ImagePlus size={21} color={colors.action} />
      </Pressable>

      <View style={styles.feedHeader}>
        <Text style={styles.heading}>Feed da comunidade</Text>
        <Pressable accessibilityRole="button" onPress={() => void loadPosts()}>
          <Text style={styles.refreshText}>Atualizar</Text>
        </Pressable>
      </View>

      {loading && posts.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.action} />
          <Text style={styles.muted}>Carregando publicações...</Text>
        </View>
      ) : null}
      {!!error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void loadPosts()}>
            <Text style={styles.retryText}>Tentar novamente</Text>
          </Pressable>
        </View>
      )}
      {!loading && !error && posts.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.muted}>Ainda não há publicações. Crie a primeira!</Text>
        </View>
      ) : null}
      {posts.map((post) => (
        <PostCard
          key={post._id}
          post={post}
          userId={userId}
          liking={likingId === post._id}
          commenting={commentingId === post._id}
          onLike={() => void toggleLike(post)}
          onComment={(text, parentId) => addComment(post._id, text, parentId)}
          onCommentLike={(commentId, liked) => setCommentLike(post._id, commentId, liked)}
          onEdit={() => openEditPost(post)}
          onDelete={() => confirmDelete(post)}
        />
      ))}
      {hasMore && (
        <Pressable
          accessibilityRole="button"
          disabled={loadingMore}
          onPress={() => void loadPosts(page + 1)}
          style={styles.moreButton}
        >
          {loadingMore ? (
            <ActivityIndicator color={colors.action} />
          ) : (
            <Text style={styles.moreText}>Carregar mais publicações</Text>
          )}
        </Pressable>
      )}

      <Modal
        visible={composerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => !publishing && setComposerOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalPage}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingPost ? 'Editar publicação' : 'Criar publicação'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                disabled={publishing}
                onPress={() => setComposerOpen(false)}
              >
                <X size={24} color={colors.textDark} />
              </Pressable>
            </View>
            <Text style={styles.modalAuthor}>Publicando como {authorName}</Text>
            <TextInput
              accessibilityLabel="Título da publicação"
              style={styles.titleInput}
              placeholder="Dê um título à publicação"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
              maxLength={200}
            />
            <TextInput
              accessibilityLabel="Descrição da publicação"
              style={styles.descriptionInput}
              placeholder="O que você quer compartilhar?"
              placeholderTextColor={colors.textMuted}
              value={description}
              onChangeText={setDescription}
              maxLength={2000}
              multiline
              textAlignVertical="top"
            />
            <Text style={styles.fieldLabel}>Categoria</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.categoryRow}>
                {categories.map((item) => (
                  <Pressable
                    key={item.value}
                    onPress={() => setCategory(item.value)}
                    style={[
                      styles.categoryButton,
                      category === item.value && styles.categoryButtonActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryButtonText,
                        category === item.value && styles.categoryButtonTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            {photo || editingPost?.imagem?.url ? (
              <View>
                <Image
                  source={{ uri: photo?.uri || editingPost?.imagem?.url || '' }}
                  style={styles.preview}
                />
                <Pressable onPress={() => void pickPhoto()}>
                  <Text style={styles.removePhoto}>Trocar imagem</Text>
                </Pressable>
                {photo && (
                  <Pressable onPress={() => setPhoto(null)}>
                    <Text style={styles.removePhoto}>Cancelar nova imagem</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <Pressable style={styles.photoButton} onPress={() => void pickPhoto()}>
                <ImagePlus size={20} color={colors.action} />
                <Text style={styles.photoButtonText}>Adicionar foto</Text>
              </Pressable>
            )}
            {!!composeError && <Text style={styles.errorText}>{composeError}</Text>}
            <Pressable
              accessibilityRole="button"
              disabled={publishing}
              onPress={() => void publish()}
              style={[styles.publishButton, publishing && styles.disabledButton]}
            >
              {publishing ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.publishText}>
                  {editingPost ? 'Salvar alterações' : 'Publicar'}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const useStyles = defineStyles((colors) => StyleSheet.create({
  feed: { gap: 14 },
  createCard: {
    backgroundColor: colors.surface,
    borderRadius: 15,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    elevation: 2,
  },
  createAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.actionFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
  },
  feedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: { fontSize: 20, color: colors.textDark, fontWeight: '800' },
  refreshText: { color: colors.action, fontWeight: '700' },
  center: { padding: 26, alignItems: 'center', gap: 12 },
  muted: { color: colors.textMuted, textAlign: 'center' },
  errorBox: {
    padding: 15,
    borderRadius: 12,
    backgroundColor: colors.errorBackground,
    gap: 8,
  },
  errorText: { color: colors.errorText, fontSize: 13 },
  retryText: { color: colors.action, fontWeight: '700' },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontWeight: '800', fontSize: 17 },
  authorInfo: { flex: 1 },
  ownerActions: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  author: { color: colors.textDark, fontWeight: '800' },
  date: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
  tag: {
    backgroundColor: colors.tone('#e3f6e9', colors.tabsBackground),
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  tagText: { color: colors.brandText, fontSize: 11, fontWeight: '700' },
  counts: { flexDirection: 'row', justifyContent: 'space-between' },
  countText: { color: colors.textMuted, fontSize: 12 },
  actions: {
    borderTopWidth: 1,
    borderTopColor: colors.tone('#edf0ed', colors.border),
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 5 },
  actionText: { color: colors.loginMuted, fontWeight: '700', fontSize: 13 },
  likedText: { color: colors.tone('#df4d62', "#ff899b") },
  comments: { gap: 9, borderTopWidth: 1, borderTopColor: colors.tone('#edf0ed', colors.border), paddingTop: 12 },
  emptyComments: { color: colors.textMuted, fontSize: 12 },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: colors.tone('#f1f4f1', colors.tabsBackground), borderRadius: 12, paddingHorizontal: 10, paddingBottom: 10 },
  commentBody: { flex: 1 },
  commentAuthorLink: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  commentAvatar: { width: 30, height: 30, borderRadius: 15 },
  commentInitial: { color: colors.white, fontSize: 13, fontWeight: '800' },
  commentLike: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 44, minHeight: 44 },
  commentAuthor: { color: colors.textDark, fontWeight: '800', fontSize: 12 },
  commentAuthorCopy: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 6,
    paddingVertical: 4,
  },
  commentAge: { color: colors.textMuted, fontSize: 10 },
  commentText: { color: colors.loginMuted, fontSize: 13, marginLeft: 38 },
  commentThread: { gap: 4 },
  threadActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, marginLeft: 16 },
  threadButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 4 },
  threadButtonText: { color: colors.action, fontSize: 12, fontWeight: '700' },
  threadReplies: { marginLeft: 18, borderLeftWidth: 2, borderLeftColor: colors.border, paddingLeft: 10, gap: 8 },
  commentComposer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  commentInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: colors.tone('#f1f4f1', colors.tabsBackground),
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 8,
    color: colors.textDark,
  },
  sendButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 15,
    backgroundColor: colors.actionFill,
  },
  sendText: { color: colors.white, fontWeight: '800', fontSize: 12 },
  moreButton: {
    borderRadius: 12,
    backgroundColor: colors.surface,
    padding: 14,
    alignItems: 'center',
  },
  moreText: { color: colors.action, fontWeight: '800' },
  modalPage: { flex: 1, backgroundColor: colors.surface },
  modalContent: { padding: 20, gap: 16 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { color: colors.textDark, fontSize: 22, fontWeight: '800' },
  modalAuthor: { color: colors.textMuted },
  titleInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 13,
    color: colors.textDark,
  },
  descriptionInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 13,
    minHeight: 135,
    color: colors.textDark,
  },
  fieldLabel: { color: colors.textDark, fontWeight: '700' },
  categoryRow: { flexDirection: 'row', gap: 8 },
  categoryButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  categoryButtonActive: { backgroundColor: colors.actionFill, borderColor: colors.action },
  categoryButtonText: { color: colors.textDark, fontSize: 12 },
  categoryButtonTextActive: { color: colors.white, fontWeight: '700' },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 13,
  },
  photoButtonText: { color: colors.action, fontWeight: '700' },
  preview: { width: '100%', height: 220, borderRadius: 10 },
  removePhoto: { color: colors.error, marginTop: 8, fontWeight: '700' },
  publishButton: {
    borderRadius: 10,
    backgroundColor: colors.actionFill,
    padding: 15,
    alignItems: 'center',
  },
  disabledButton: { backgroundColor: colors.actionDisabled },
  publishText: { color: colors.white, fontWeight: '800' },
}));
