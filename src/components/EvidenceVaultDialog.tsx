"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { AppState } from "@/lib/types";
import { EvidenceVaultView } from "./EvidenceVaultView";

interface EvidenceVaultDialogProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
}

export function EvidenceVaultDialog({ open, state, onClose }: EvidenceVaultDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="vault-dialog-title"
      onCancel={() => onClose()}
      className="w-[min(920px,calc(100vw-2rem))]"
    >
      <div className="flex items-center justify-between border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
        <div>
          <h2
            id="vault-dialog-title"
            className="font-serif-botanical text-xl font-semibold text-[#15251D]"
          >
            Kho bằng chứng học tập (evidence/)
          </h2>
          <p className="text-xs text-[#475D51]">
            {state.subjects.length} môn học · {state.evidenceFiles.length} tài liệu đã lưu
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng kho bằng chứng"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51] hover:text-[#15251D]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6">
        <EvidenceVaultView state={state} />
      </div>
    </dialog>
  );
}
