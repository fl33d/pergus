import type { RunResult } from "../api";
import { ArchiveIcon, FolderIcon, PinIcon, TrashIcon } from "./Icons";
import { RunStatusIcon } from "./RunStatusIcon";

export function RecentRun({ run, pinned, leaving, confirmDelete, onOpen, onPin, onArchive, onDelete }: { run: RunResult; pinned: boolean; leaving?: boolean; confirmDelete?: boolean; onOpen: () => void; onPin: () => void; onArchive: () => void; onDelete: () => void }) {
  return (
    <li className={`recent-run group${leaving ? " is-leaving" : ""}`}>
      <button className="recent-run-open" onClick={onOpen} title={run.prompt}>
        <span className="recent-status-icon" aria-hidden="true"><RunStatusIcon status={run.status} size={15} /></span>
        <span className="recent-folder-icon" aria-hidden="true">{run.folder && <FolderIcon size={12} />}</span>
        <span className="recent-run-title">{run.prompt || "Untitled task"}<span className="sr-only"> ({run.status})</span></span>
      </button>
      <button className={`recent-pin recent-action${pinned ? " is-pinned" : ""}`} onClick={(event) => { event.stopPropagation(); onPin(); }} aria-label={`${pinned ? "Unpin" : "Pin"} ${run.prompt}`} aria-pressed={pinned} title={pinned ? "Unpin" : "Pin"}><PinIcon size={13} /></button>
      <button className="recent-pin recent-action" onClick={(event) => { event.stopPropagation(); onArchive(); }} aria-label={`Archive ${run.prompt}`} title="Archive"><ArchiveIcon size={13} /></button>
      {confirmDelete ? (
        <button className="recent-pin recent-action is-confirm" onClick={(event) => { event.stopPropagation(); onDelete(); }} aria-label={`Confirm delete ${run.prompt}`} title="Select again to delete"><TrashIcon size={13} /><span>Sure?</span></button>
      ) : (
        <button className="recent-pin recent-action is-danger" onClick={(event) => { event.stopPropagation(); onDelete(); }} aria-label={`Delete ${run.prompt}`} title="Delete"><TrashIcon size={13} /></button>
      )}
    </li>
  );
}
