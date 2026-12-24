import { useEffect, useRef, useState } from "react";

export function UserPrompt({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [fullHeight, setFullHeight] = useState<number | undefined>(undefined);
  const isLong = text.length > 420 || text.split("\n").length > 6;
  useEffect(() => { const el = bodyRef.current; if (el) setFullHeight(el.scrollHeight); }, [text]);
  const lead = text.match(/^(\s*)(\/[\w-]+|@[\w.-]+|\$[\w-]+)/);
  return (
    <div className={`conversation-prompt ${isLong && !expanded ? "is-collapsed" : ""}`}>
      <div ref={bodyRef} className="conversation-prompt-body" style={isLong ? { maxHeight: expanded ? fullHeight : 140 } : undefined}>
        <p>{lead ? <>{lead[1]}<span className="prompt-token">{lead[2]}</span>{text.slice(lead[0].length)}</> : text}</p>
      </div>
      {isLong && <button type="button" className="conversation-prompt-toggle" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "Show less" : "Show more"}</button>}
    </div>
  );
}
