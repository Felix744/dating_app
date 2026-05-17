export type PresenceStatus = { label: string; isOnline: boolean };

export function formatLastSeen(lastSeen: string | null | undefined): PresenceStatus {
  if (!lastSeen) return { label: 'Recently active', isOnline: false };

  const diffMs = Date.now() - new Date(lastSeen).getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMs / 3_600_000);
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffMin < 3)  return { label: 'Active now',       isOnline: true  };
  if (diffMin < 60) return { label: `Active ${diffMin}m ago`,   isOnline: false };
  if (diffHours < 24) return { label: `Active ${diffHours}h ago`, isOnline: false };
  if (diffDays === 1) return { label: 'Active yesterday',  isOnline: false };
  if (diffDays < 7)   return { label: `Active ${diffDays}d ago`, isOnline: false };
  return { label: 'Active a while ago', isOnline: false };
}
