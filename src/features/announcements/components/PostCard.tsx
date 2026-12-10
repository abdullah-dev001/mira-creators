import { ExternalLink, ImageOff, Pin } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Chip";
import { Skeleton } from "@/components/ui/Skeleton";
import { splitLinks } from "@/features/messages/format";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useImageUrl } from "../api";

export type CardPost = {
  id: string;
  body: string;
  link_url: string | null;
  image_path: string | null;
  pinned: boolean;
  published_at: string | null;
  edited_at: string | null;
  created_at?: string;
};

type Props = {
  post: CardPost;
  /** Makes the text area a link to the post page. */
  href?: string;
  /** Dot for an unseen post. */
  unseen?: boolean;
  /** Badges under the author line (admin: status, audience). */
  meta?: ReactNode;
  footer?: ReactNode;
  className?: string;
};

const linkRel = "noopener noreferrer nofollow";

/**
 * Twitter-style post from "Mira team". The text is admin-written: plain text with https links
 * made clickable (rel noopener noreferrer nofollow). Nothing about other users is ever shown.
 */
export function PostCard({ post, href, unseen, meta, footer, className }: Props) {
  const when = post.published_at ?? post.created_at;
  const body = (
    <p className="text-[15px] leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap">
      <AdminText text={post.body} />
    </p>
  );
  return (
    <article
      aria-labelledby={`post-${post.id}`}
      className={cn("rounded-xl border border-border bg-surface px-4 py-3.5 sm:px-5", className)}
    >
      <div className="flex gap-3">
        <Avatar name="Mira team" />
        <div className="min-w-0 flex-1 space-y-2">
          <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span id={`post-${post.id}`} className="text-sm font-bold">
              Mira team
            </span>
            {when && (
              <time dateTime={when} className="text-xs text-muted">
                {formatRelative(when)}
              </time>
            )}
            {post.edited_at && <span className="text-xs text-muted">· edited</span>}
            {post.pinned && (
              <Badge tone="muted" className="gap-1">
                <Pin aria-hidden="true" className="size-3" /> Pinned
              </Badge>
            )}
            {unseen && (
              <span className="flex items-center gap-1 text-xs font-bold text-accent">
                <span aria-hidden="true" className="size-2 rounded-full bg-badge" /> New
              </span>
            )}
          </header>
          {meta && <div className="flex flex-wrap gap-1.5">{meta}</div>}
          {href ? (
            <Link to={href} className="block rounded-sm hover:opacity-90">
              {body}
            </Link>
          ) : (
            body
          )}
          {post.image_path && <PostImage path={post.image_path} />}
          {post.link_url && <LinkPreview url={post.link_url} />}
          {footer}
        </div>
      </div>
    </article>
  );
}

function AdminText({ text }: { text: string }) {
  return splitLinks(text).map((s, i) =>
    s.kind === "link" ? (
      <a
        key={i}
        href={s.value}
        target="_blank"
        rel={linkRel}
        className="font-medium text-accent underline underline-offset-2"
      >
        {s.value}
      </a>
    ) : (
      <span key={i}>{s.value}</span>
    ),
  );
}

function LinkPreview({ url }: { url: string }) {
  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // shown as is
  }
  return (
    <a
      href={url}
      target="_blank"
      rel={linkRel}
      className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-inset"
    >
      <ExternalLink aria-hidden="true" className="size-4 shrink-0 text-muted" />
      <span className="min-w-0 truncate font-medium">{host}</span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Private image through a short-lived signed URL (storage checks the caller can see the post). */
export function PostImage({ path }: { path: string }) {
  const url = useImageUrl(path);
  if (url.isPending) return <Skeleton className="aspect-video w-full rounded-lg" />;
  if (url.isError || !url.data)
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-inset text-sm text-muted">
        <ImageOff aria-hidden="true" className="mr-2 size-4" /> Image not available
      </div>
    );
  return (
    <img
      src={url.data}
      alt="Announcement image"
      loading="lazy"
      referrerPolicy="no-referrer"
      className="max-h-[480px] w-full rounded-lg border border-border bg-inset object-contain"
    />
  );
}
