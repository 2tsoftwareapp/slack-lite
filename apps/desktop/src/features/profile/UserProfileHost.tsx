import { useUserProfileStore } from "@/lib/userProfileStore";
import { UserProfileDrawer } from "./UserProfileDrawer";
import { UserProfilePopover } from "./UserProfilePopover";

/** Global host mounted once in App.tsx for the interactive User Profile Popover & Drawer. */
export function UserProfileHost() {
  const active = useUserProfileStore((s) => s.active);
  if (!active) return null;

  if (active.mode === "popover") {
    return (
      <UserProfilePopover
        workspaceId={active.workspaceId}
        userId={active.userId}
        fallbackName={active.fallbackName}
        fallbackAvatar={active.fallbackAvatar}
        anchor={active.anchor}
      />
    );
  }

  return (
    <UserProfileDrawer
      workspaceId={active.workspaceId}
      userId={active.userId}
      fallbackName={active.fallbackName}
      fallbackAvatar={active.fallbackAvatar}
    />
  );
}
