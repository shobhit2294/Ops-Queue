"use client";

import { useEffect } from "react";

export interface ToastData {
  id: number;
  kind: "success" | "error";
  text: string;
}

interface Props {
  toast: ToastData | null;
  onDismiss: () => void;
}

export default function Toast({ toast, onDismiss }: Props) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, toast.kind === "error" ? 7000 : 4000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div
      className={"toast toast-" + toast.kind}
      role={toast.kind === "error" ? "alert" : "status"}
      aria-live={toast.kind === "error" ? "assertive" : "polite"}
    >
      <span>{toast.text}</span>
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss message">
        x
      </button>
    </div>
  );
}