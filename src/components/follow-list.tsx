"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { act } from "@/lib/client";
import { Avatar } from "@/components/ui";

type Person = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  hue: number;
  isFollowing: boolean;
  isSelf: boolean;
};

export function FollowList({
  username,
  initialList,
  signedIn,
}: {
  username: string;
  initialList: "followers" | "following";
  signedIn: boolean;
}) {
  const router = useRouter();
  const [list, setList] = useState<"followers" | "following">(initialList);
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/users/${username}/follows?list=${list}`)
      .then(async (res) => {
        const data = (await res.json()) as { people?: Person[]; error?: string };
        if (!res.ok) throw new Error(data.error || "Could not load that list.");
        setPeople(data.people ?? []);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load that list."));
  }, [username, list]);

  async function toggle(person: Person) {
    if (!signedIn) {
      router.push(`/sign-in?next=${encodeURIComponent(`/u/${username}/follows?list=${list}`)}`);
      return;
    }
    const next = !person.isFollowing;
    setPeople((current) => current.map((item) => (item.username === person.username ? { ...item, isFollowing: next } : item)));
    try {
      await act({ type: next ? "follow" : "unfollow", username: person.username });
    } catch {
      setPeople((current) => current.map((item) => (item.username === person.username ? { ...item, isFollowing: person.isFollowing } : item)));
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 border-b border-[#E7E3DA] text-sm font-semibold">
        {(["followers", "following"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setList(item)}
            className={`relative py-3 capitalize ${list === item ? "text-[#1C1917]" : "text-[#878075]"}`}
          >
            {item}
            {list === item ? <span className="absolute inset-x-[24%] -bottom-px h-[2.5px] rounded-t-full bg-[#D9531E]" /> : null}
          </button>
        ))}
      </div>
      {error ? <p className="mt-4 text-sm text-terra">{error}</p> : null}
      {people.length === 0 && !error ? <p className="mt-6 text-muted">{list === "followers" ? "No followers yet." : "Not following anyone yet."}</p> : null}
      <ul className="mt-2">
        {people.map((person) => (
          <li key={person.username} className="flex items-center gap-3 border-b border-[#F0ECE4] py-3">
            <Link href={`/u/${person.username}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={person.displayName} hue={person.hue} size={44} src={person.avatarUrl} />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-[#1C1917]">{person.displayName}</span>
                <span className="block truncate text-sm text-[#78716C]">@{person.username}</span>
                {person.bio ? <span className="mt-0.5 block truncate text-sm text-[#44403C]">{person.bio}</span> : null}
              </span>
            </Link>
            {person.isSelf ? null : (
              <button type="button" className="btn btn-ghost" onClick={() => void toggle(person)}>
                {person.isFollowing ? "Following" : "Follow"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
