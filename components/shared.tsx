"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
export function Dialog({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      className={"dialog " + (wide ? "wide" : "")}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button className="icon" onClick={onClose} aria-label="关闭">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function download(
  name: string,
  content: string,
  type = "text/plain;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function date(iso: string) {
  return new Date(iso).toLocaleDateString("zh-CN");
}
export function newDraft(
  form: string,
  refs: import("../lib/types").Clip[] = [],
): import("../lib/types").Draft {
  return {
    id: crypto.randomUUID(),
    title: "",
    body: "",
    form,
    book: "我的诗集",
    author: "",
    created: new Date().toISOString(),
    updated: new Date().toISOString(),
    deleted: false,
    refs,
    revisions: [],
    goal: "",
    keep: "",
    mode: "只问我问题",
    allow: [],
  };
}
