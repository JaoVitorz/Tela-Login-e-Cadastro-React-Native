import { profileApi } from '@/services/profileApi';
import { getPostsErrorMessage, postsApi } from '@/services/postsApi';
import type { CommunityProfile } from '@/types/profile';

export interface CommunityProfileResult {
  profile: CommunityProfile;
  detailsAvailable: boolean;
}

export async function getCommunityProfile(userId: string): Promise<CommunityProfileResult | null> {
  const profile = await profileApi.getProfileByUserId(userId);
  if (profile?.nome?.trim()) return { profile, detailsAvailable: true };

  // Um perfil pode existir antes de o nome ser preenchido no microsserviço.
  try {
    const author = await postsApi.getAuthor(userId);
    if (profile) {
      const nome = author?.nome?.trim();
      return { profile: nome ? { ...profile, nome } : profile, detailsAvailable: true };
    }
    return author ? { profile: author, detailsAvailable: false } : null;
  } catch (error) {
    if (profile) return { profile, detailsAvailable: true };
    throw new Error(getPostsErrorMessage(error));
  }
}
