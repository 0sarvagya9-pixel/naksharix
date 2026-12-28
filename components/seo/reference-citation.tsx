"use client";

import { useState } from "react";

export function ReferenceCitation({citation}: {citation: string}) {
  const [message,setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(citation);
      setMessage("Reference copied.");
    } catch {
      setMessage("Select the text above to copy the reference.");
    }
  }
  return (
    <div className="mt-5 border-t border-[#d9c4a6] pt-4">
      <p className="text-sm font-semibold">Suggested citation</p>
      <p className="mt-1 select-all break-words text-sm" dir="ltr">{citation}</p>
      <button type="button" onClick={copy} className="mt-2 min-h-11 text-sm font-semibold underline underline-offset-4">Copy citation</button>
      <span className="ml-3 text-sm" role="status">{message}</span>
    </div>
  );
}
