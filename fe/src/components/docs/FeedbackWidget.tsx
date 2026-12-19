'use client';

import { Button } from '@/components/atoms/button';
import { GUIDE_ENDPOINTS } from '@/configs/endpoints/guide.endpoints';
import { baseurl } from '@/configs/repo.config';
import type { DocAudience } from '@/lib/docs/schema';
import { getAccessToken } from '@/utils/session-cookie';
import { CheckCircle2, Loader2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState } from 'react';

interface FeedbackWidgetProps {
  articleSlug: string;
  audience: DocAudience;
}

export function FeedbackWidget({ articleSlug, audience }: FeedbackWidgetProps) {
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendFeedback = async (choice: boolean, text: string) => {
    setSubmitting(true);
    setError(null);
    try {
      const token = getAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(`${baseurl}${GUIDE_ENDPOINTS.FEEDBACK}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          articleSlug,
          audience,
          helpful: choice,
          comment: text.trim() || undefined,
        }),
      });

      if (!res.ok) {
        throw new Error('Umpan balik gagal dikirim. Silakan coba beberapa saat lagi.');
      }

      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim umpan balik.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = (choice: boolean) => {
    setHelpful(choice);
    setSubmitted(false);
    setError(null);
    if (choice) {
      void sendFeedback(true, '');
    }
  };

  return (
    <section
      aria-label="Umpan balik artikel"
      className="mt-8 rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Apakah panduan ini membantu?</p>
          <p className="text-xs text-muted-foreground">
            Masukan Anda membantu kami menyempurnakan dokumentasi SIMAD.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={helpful === true ? 'default' : 'outline'}
            size="sm"
            disabled={submitting}
            onClick={() => handleVote(true)}
            className="min-h-10 sm:min-h-9 gap-1.5"
          >
            <ThumbsUp className="size-4" aria-hidden="true" />
            Ya
          </Button>
          <Button
            type="button"
            variant={helpful === false ? 'destructive' : 'outline'}
            size="sm"
            disabled={submitting}
            onClick={() => handleVote(false)}
            className="min-h-10 sm:min-h-9 gap-1.5"
          >
            <ThumbsDown className="size-4" aria-hidden="true" />
            Tidak
          </Button>
        </div>
      </div>

      {helpful === false && !submitted && (
        <form
          className="mt-4 space-y-2.5 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void sendFeedback(false, comment);
          }}
        >
          <label
            htmlFor={`feedback-comment-${articleSlug}`}
            className="block text-xs font-medium text-foreground"
          >
            Bagian mana yang perlu diperjelas? (opsional, maks. 500 karakter)
          </label>
          <textarea
            id={`feedback-comment-${articleSlug}`}
            rows={3}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Contoh: langkah unggah berkas belum menjelaskan batas ukuran file..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{comment.length}/500</span>
            <Button type="submit" size="sm" disabled={submitting} className="min-h-10 sm:min-h-9">
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" />
                  Mengirim...
                </>
              ) : (
                'Kirim Masukan'
              )}
            </Button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      {submitted && (
        <output className="mt-3 flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-xs font-medium text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Terima kasih atas umpan balik Anda.
        </output>
      )}
    </section>
  );
}
