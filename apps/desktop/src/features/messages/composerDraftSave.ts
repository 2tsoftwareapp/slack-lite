export function createComposerDraftSave() {
  let pending: { timer: ReturnType<typeof setTimeout>; write: () => void } | undefined;

  const cancel = () => {
    if (pending) clearTimeout(pending.timer);
    pending = undefined;
  };
  const flush = () => {
    const write = pending?.write;
    cancel();
    write?.();
  };

  return {
    cancel,
    flush,
    schedule(write: () => void) {
      cancel();
      pending = { timer: setTimeout(flush, 350), write };
    },
  };
}
