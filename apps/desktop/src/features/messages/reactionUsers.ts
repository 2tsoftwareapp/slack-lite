import type { WorkspaceUser } from "@/types";

export interface ResolvedReactor {
  userId: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  isSelf: boolean;
}

export function resolveReactors(
  userIds: string[],
  usersById: Map<string, WorkspaceUser>,
  ownUserId: string | null,
): ResolvedReactor[] {
  const list = userIds.map((uid) => {
    const u = usersById.get(uid);
    const isSelf = Boolean(ownUserId && uid === ownUserId);
    const name = isSelf
      ? "You"
      : u?.displayName || u?.realName || u?.username || uid;
    return {
      userId: uid,
      name,
      handle: u?.username ?? null,
      avatarUrl: u?.avatarUrl ?? null,
      isSelf,
    };
  });
  // Place "You" first, matching official Slack's tooltip convention.
  return list.sort((a, b) => Number(b.isSelf) - Number(a.isSelf));
}

/** Formats Slack-style reactor list ("You, Bob, and 2 others"). */
export function formatReactorNames(
  reactors: ResolvedReactor[],
  totalCount: number,
): string {
  const names = reactors.map((r) => r.name);
  const effectiveTotal = Math.max(totalCount, names.length);
  if (names.length === 0) {
    return `${effectiveTotal} ${effectiveTotal === 1 ? "person" : "people"}`;
  }
  if (names.length === 1 && effectiveTotal === 1) return names[0];
  if (names.length === 2 && effectiveTotal === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3 && effectiveTotal === 3) {
    return `${names[0]}, ${names[1]}, and ${names[2]}`;
  }
  const shown = names.slice(0, 3);
  const remaining = effectiveTotal - shown.length;
  return `${shown.join(", ")}, and ${remaining} ${remaining === 1 ? "other" : "others"}`;
}
