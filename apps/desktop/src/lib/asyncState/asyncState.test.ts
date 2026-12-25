import { describe, expect, test } from "bun:test";
import {
  beginIpcCall,
  cancelAsyncActions,
  endIpcCall,
  getActiveIpcCount,
  isActionInFlight,
  resetAsyncSequences,
  resetIpcTracker,
  runAsyncAction,
  subscribeActiveIpc,
  type AsyncState,
} from "./index";

describe("runAsyncAction common wrapper", () => {
  test("transitions start(loading) -> success(done)", async () => {
    resetAsyncSequences();
    const statuses: string[] = [];

    const result = await runAsyncAction({
      key: "test-ok",
      onStart: (s: AsyncState) => statuses.push(s.status),
      task: async () => "payload",
      onSuccess: (_data, s) => statuses.push(s.status),
      onError: (_err, s) => statuses.push(s.status),
    });

    expect(result.ok).toBe(true);
    expect(result.data).toBe("payload");
    expect(statuses).toEqual(["loading", "success"]);
    expect(isActionInFlight("test-ok")).toBe(false);
  });

  test("transitions start(loading) -> error with normalized CommandError", async () => {
    resetAsyncSequences();
    const statuses: string[] = [];

    const result = await runAsyncAction({
      key: "test-err",
      onStart: (s) => statuses.push(s.status),
      task: async () => {
        throw { code: "session_expired", message: "Token expired" };
      },
      onSuccess: (_data, s) => statuses.push(s.status),
      onError: (_err, s) => statuses.push(s.status),
    });

    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("session_expired");
    expect(statuses).toEqual(["loading", "error"]);
  });

  test("mode='latest' discards stale earlier responses on rapid clicks", async () => {
    resetAsyncSequences();
    const applied: string[] = [];

    let resolveFirst!: (value: string) => void;
    const firstPromise = runAsyncAction({
      key: "channel-messages",
      mode: "latest",
      onStart: () => {},
      task: () =>
        new Promise<string>((resolve) => {
          resolveFirst = resolve;
        }),
      onSuccess: (data) => applied.push(data),
      onError: () => {},
    });

    const secondPromise = runAsyncAction({
      key: "channel-messages",
      mode: "latest",
      onStart: () => {},
      task: async () => "channel-B",
      onSuccess: (data) => applied.push(data),
      onError: () => {},
    });

    await secondPromise;
    resolveFirst("channel-A-stale");
    const firstResult = await firstPromise;

    expect(firstResult.stale).toBe(true);
    expect(applied).toEqual(["channel-B"]);
  });

  test("mode='drop' ignores duplicate concurrent calls", async () => {
    resetAsyncSequences();
    let executions = 0;
    let releaseFirst!: () => void;

    const first = runAsyncAction({
      key: "messages:more",
      mode: "drop",
      onStart: () => {},
      task: () =>
        new Promise<string>((resolve) => {
          executions += 1;
          releaseFirst = () => resolve("page-2");
        }),
      onSuccess: () => {},
      onError: () => {},
    });

    const duplicate = await runAsyncAction({
      key: "messages:more",
      mode: "drop",
      onStart: () => {},
      task: async () => {
        executions += 1;
        return "duplicate";
      },
      onSuccess: () => {},
      onError: () => {},
    });

    expect(duplicate.dropped).toBe(true);
    expect(executions).toBe(1);

    releaseFirst();
    const firstResult = await first;
    expect(firstResult.ok).toBe(true);
    expect(isActionInFlight("messages:more")).toBe(false);
  });

  test("mode='queue' executes overlapping calls sequentially in FIFO order", async () => {
    resetAsyncSequences();
    const order: string[] = [];
    const remainingCounts: number[] = [];
    let releaseFirst!: () => void;

    const first = runAsyncAction({
      key: "messages:send",
      mode: "queue",
      onStart: () => order.push("start-1"),
      task: () =>
        new Promise<string>((resolve) => {
          releaseFirst = () => resolve("msg-1");
        }),
      onSuccess: (val, _s, meta) => {
        order.push(`done-${val}`);
        remainingCounts.push(meta.remainingInFlight);
      },
      onError: () => {},
    });

    const second = runAsyncAction({
      key: "messages:send",
      mode: "queue",
      onStart: () => order.push("start-2"),
      task: async () => "msg-2",
      onSuccess: (val, _s, meta) => {
        order.push(`done-${val}`);
        remainingCounts.push(meta.remainingInFlight);
      },
      onError: () => {},
    });

    await Promise.resolve();
    expect(order).toEqual(["start-1"]);
    releaseFirst();

    await Promise.all([first, second]);
    expect(order).toEqual(["start-1", "done-msg-1", "start-2", "done-msg-2"]);
    expect(remainingCounts).toEqual([1, 0]);
    expect(isActionInFlight("messages:send")).toBe(false);
  });

  test("mode='parallel' tracks remainingInFlight across overlapping calls", async () => {
    resetAsyncSequences();
    const remainingHistory: number[] = [];
    let releaseA!: () => void;
    let releaseB!: () => void;

    const reqA = runAsyncAction({
      key: "files",
      mode: "parallel",
      onStart: () => {},
      task: () => new Promise<string>((r) => (releaseA = () => r("A"))),
      onSuccess: (_val, _s, meta) => remainingHistory.push(meta.remainingInFlight),
      onError: () => {},
    });

    const reqB = runAsyncAction({
      key: "files",
      mode: "parallel",
      onStart: () => {},
      task: () => new Promise<string>((r) => (releaseB = () => r("B"))),
      onSuccess: (_val, _s, meta) => remainingHistory.push(meta.remainingInFlight),
      onError: () => {},
    });

    releaseA();
    await reqA;
    releaseB();
    await reqB;

    expect(remainingHistory).toEqual([1, 0]);
    expect(isActionInFlight("files")).toBe(false);
  });

  test("cancelAsyncActions invalidates in-flight calls across all modes (including drop)", async () => {
    resetAsyncSequences();
    const applied: string[] = [];
    let finishDrop!: (val: string) => void;

    const dropReq = runAsyncAction({
      key: "messages:more",
      mode: "drop",
      onStart: () => {},
      task: () =>
        new Promise<string>((resolve) => {
          finishDrop = resolve;
        }),
      onSuccess: (val) => applied.push(val),
      onError: () => applied.push("err"),
    });

    cancelAsyncActions("messages:more");
    finishDrop("stale-older-page");
    const res = await dropReq;

    expect(res.stale).toBe(true);
    expect(applied).toEqual([]);
    expect(isActionInFlight("messages:more")).toBe(false);
  });

  test("timeoutMs prevents permanent stuck loading state", async () => {
    resetAsyncSequences();
    let timedOut = false;

    const res = await runAsyncAction({
      key: "slow-ipc",
      timeoutMs: 25,
      onStart: () => {},
      task: () => new Promise<string>(() => {}),
      onSuccess: () => {},
      onError: (err) => {
        timedOut = err.code === "network_error";
      },
    });

    expect(res.ok).toBe(false);
    expect(timedOut).toBe(true);
    expect(isActionInFlight("slow-ipc")).toBe(false);
  });

  test("global IPC tracker accurately reflects multiple concurrent Rust calls", () => {
    resetIpcTracker();
    const observed: number[] = [];
    const unsubscribe = subscribeActiveIpc(() => observed.push(getActiveIpcCount()));

    beginIpcCall();
    beginIpcCall();
    expect(getActiveIpcCount()).toBe(2);
    endIpcCall();
    expect(getActiveIpcCount()).toBe(1);
    endIpcCall();
    expect(getActiveIpcCount()).toBe(0);

    unsubscribe();
    expect(observed).toEqual([1, 2, 1, 0]);
  });
});
