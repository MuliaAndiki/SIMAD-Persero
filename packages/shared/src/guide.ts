/**
 * Kontrak bersama modul Guide & Help Feedback (Backend & Frontend).
 */

export interface GuideItem {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  videoUrl: string | null;
  content: string;
  category: string;
  displayOrder: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GuideQuery {
  category?: string;
  isPublished?: boolean | string;
  keyword?: string;
}

export interface CreateGuideBody {
  title: string;
  slug?: string;
  description?: string;
  videoUrl?: string;
  content: string;
  category: string;
  displayOrder?: number;
  isPublished?: boolean;
}

export type UpdateGuideBody = Partial<CreateGuideBody>;

export interface UpdateGuideStatusBody {
  isPublished: boolean;
}

export type GuideFeedbackAudience = 'candidate' | 'intern';

export interface SubmitGuideFeedbackBody {
  articleSlug: string;
  audience: GuideFeedbackAudience;
  helpful: boolean;
  comment?: string;
}
