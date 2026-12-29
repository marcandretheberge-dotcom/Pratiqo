"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { CafeChatMessage, CafeCommunityCommand, CafeCommunityCommandResult } from "@/lib/cafe/communityTypes";
import { unsettled, type OutgoingMessage } from "./chatModel";

/** Messages appear at once and leave in order. A failed one stays visible until sent again or discarded. */
export function useCafeOutbox(send: (command: CafeCommunityCommand) => Promise<CafeCommunityCommandResult>) {
  const [items, setItems] = useState<OutgoingMessage[]>([]);
  const latest = useRef(send);
  useLayoutEffect(() => { latest.current = send; }, [send]);
  const queue = useRef(Promise.resolve());

  const dispatch = useCallback((item: OutgoingMessage) => {
    queue.current = queue.current.then(async () => {
      const result = await latest.current({ action: "message.send", roomId: item.roomId, body: item.body, requestId: item.id });
      setItems(list => list.map(other => other.id === item.id ? { ...other, status: result.ok ? "sent" : "failed", code: result.ok ? undefined : result.code } : other));
    });
  }, []);
  const post = useCallback((roomId: string, body: string, known: ReadonlySet<string>) => {
    const item: OutgoingMessage = { id: crypto.randomUUID(), roomId, body, known, createdAt: new Date().toISOString(), status: "sending" };
    setItems(list => [...list, item]);
    dispatch(item);
  }, [dispatch]);
  const retry = useCallback((item: OutgoingMessage) => {
    setItems(list => list.map(other => other.id === item.id ? { ...other, status: "sending", code: undefined } : other));
    dispatch(item);
  }, [dispatch]);
  const discard = useCallback((id: string) => setItems(list => list.filter(item => item.id !== id)), []);
  /** Forget what the server now shows. */
  const settle = useCallback((roomId: string, messages: CafeChatMessage[], meId: string) => setItems(list => {
    const here = list.filter(item => item.roomId === roomId);
    if (!here.length) return list;
    const left = new Set(unsettled(here, messages, meId).map(item => item.id));
    return left.size === here.length ? list : list.filter(item => item.roomId !== roomId || left.has(item.id));
  }), []);
  return { items, post, retry, discard, settle };
}
