import Link from "next/link";
import { ago } from "@/lib/format";
import type { Comment } from "@/lib/types";
import { CommentForm, ReportButton } from "./engage";
import { Avatar } from "./ui";

export function Thread({
  comments,
  targetType,
  targetId,
  signedIn,
  framed = false,
}: {
  comments: Comment[];
  targetType: "post" | "recipe";
  targetId: string;
  signedIn: boolean;
  framed?: boolean;
}) {
  return (
    <section className={framed ? "" : "mt-12"}>
      {framed ? null : <h2 className="font-display text-3xl">Comments</h2>}
      <ul className={`${framed ? "" : "mt-4"} space-y-4`}>
        {comments.length === 0 ? <li className="text-muted">No comments yet. The first one sets the table.</li> : null}
        {comments.map((comment) => (
          <li key={comment.id} className="flex gap-3">
            <Link href={`/u/${comment.username}`} aria-label={comment.displayName}>
              <Avatar name={comment.displayName} hue={comment.hue} src={comment.avatarUrl} />
            </Link>
            <div>
              <p>
                <Link href={`/u/${comment.username}`} className="font-semibold">
                  {comment.displayName}
                </Link>{" "}
                <time className="text-sm text-muted" dateTime={comment.createdAt}>
                  {ago(comment.createdAt)}
                </time>
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{comment.body}</p>
              {comment.mine ? null : (
                <div className="mt-2">
                  <ReportButton targetType="comment" targetId={comment.id} signedIn={signedIn} compact />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      <CommentForm targetType={targetType} targetId={targetId} signedIn={signedIn} />
    </section>
  );
}
