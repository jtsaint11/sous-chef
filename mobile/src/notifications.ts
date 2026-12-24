import { useEffect, useState } from "react";
import { api } from "./api";

let unread = 0;
const listeners = new Set<(count: number) => void>();

export function setUnreadCount(count: number) {
  unread = Math.max(0, count);
  listeners.forEach((listener) => listener(unread));
}

export function useUnreadCount() {
  const [count, setCount] = useState(unread);
  useEffect(() => {
    listeners.add(setCount);
    return () => {
      listeners.delete(setCount);
    };
  }, []);
  return count;
}

export async function refreshUnreadCount() {
  try {
    const data = await api<{ unreadCount: number }>("/api/mobile/notifications");
    setUnreadCount(data.unreadCount);
    return data.unreadCount;
  } catch {
    setUnreadCount(0);
    return 0;
  }
}
