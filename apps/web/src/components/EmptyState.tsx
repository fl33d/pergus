import { ArchiveIcon } from "./Icons";

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><ArchiveIcon size={17} /></div>
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  );
}
