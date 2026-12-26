import { describe, expect, it } from "bun:test";
import { useRealtimeStore } from "./realtimeStore";

describe("useRealtimeStore", () => {
  it("tracks connection state, dedupes typing users, and prunes expired entries", () => {
    useRealtimeStore.getState().reset();
    expect(useRealtimeStore.getState().connected).toBe(false);

    useRealtimeStore.getState().setConnected(true);
    expect(useRealtimeStore.getState().connected).toBe(true);

    useRealtimeStore.getState().recordTyping("C1", "U1");
    useRealtimeStore.getState().recordTyping("C1", "U1");
    useRealtimeStore.getState().recordTyping("C1", "U2");
    expect(useRealtimeStore.getState().typingByChannel["C1"]?.map((e) => e.userId)).toEqual([
      "U1",
      "U2",
    ]);

    useRealtimeStore.getState().pruneTyping(Date.now() + 10_000);
    expect(useRealtimeStore.getState().typingByChannel["C1"]).toBeUndefined();

    useRealtimeStore.getState().setPresence("U1", "active");
    expect(useRealtimeStore.getState().presenceByUser["U1"]).toBe("active");
  });
});
