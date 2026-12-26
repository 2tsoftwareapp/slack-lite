import { Loader2, Pencil } from "lucide-react";

interface ChannelMetaFieldProps {
  label: string;
  value: string | null;
  emptyLabel: string;
  placeholder: string;
  canEdit: boolean;
  editing: boolean;
  draft: string;
  saving: boolean;
  onStartEdit: () => void;
  onDraftChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
}

/** Reusable inline editable field for Channel Topic and Description in `ChannelDetailsPanel`. */
export function ChannelMetaField({
  label,
  value,
  emptyLabel,
  placeholder,
  canEdit,
  editing,
  draft,
  saving,
  onStartEdit,
  onDraftChange,
  onCancel,
  onSave,
}: ChannelMetaFieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-[var(--sl-text-muted)]">{label}</p>
        {canEdit && !editing && (
          <button
            type="button"
            onClick={onStartEdit}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--sl-link)] hover:bg-[var(--sl-canvas-hover)]"
          >
            <Pencil className="h-2.5 w-2.5" />
            {value ? "Edit" : "Add"}
          </button>
        )}
      </div>
      {editing ? (
        <div className="mt-1.5 space-y-2">
          <textarea
            autoFocus
            rows={3}
            maxLength={250}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            placeholder={placeholder}
            className="w-full resize-none rounded-md border border-[var(--sl-canvas-border)] bg-[var(--sl-canvas-surface)] p-2 text-xs text-[var(--sl-text-primary)] focus:border-[var(--sl-link)] focus:outline-none"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="rounded px-2 py-1 text-[11px] text-[var(--sl-text-muted)] hover:bg-[var(--sl-canvas-hover)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onSave}
              className="inline-flex items-center gap-1 rounded bg-[var(--sl-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--sl-accent-fg)] hover:bg-[var(--sl-accent-hover)] disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3 w-3 animate-spin" />}
              Save
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-1 whitespace-pre-wrap text-[var(--sl-text-secondary)]">
          {value || emptyLabel}
        </p>
      )}
    </div>
  );
}
