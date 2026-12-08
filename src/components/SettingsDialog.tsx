"use client";

import { useEffect, useRef, useState } from "react";
import { X, KeyRound, CheckCircle2, HardDrive, FolderOpen } from "lucide-react";
import type { GardenMode } from "@/lib/plants";
import type { AppState } from "@/lib/types";

interface SettingsDialogProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function SettingsDialog({ open, state, onClose, onSaved }: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [gardenMode, setGardenMode] = useState<GardenMode>(state.profile.gardenMode);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [clearKey, setClearKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setGardenMode(state.profile.gardenMode);
  }, [state.profile.gardenMode]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setSavedNotice(false);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: { gardenMode: GardenMode; geminiApiKey?: string | null } = {
        gardenMode,
      };
      if (clearKey) {
        payload.geminiApiKey = null;
      } else if (apiKeyInput.trim()) {
        payload.geminiApiKey = apiKeyInput.trim();
      }

      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setApiKeyInput("");
        setClearKey(false);
        setSavedNotice(true);
        await onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-dialog-title"
      onCancel={() => onClose()}
      className="w-[min(520px,calc(100vw-2rem))]"
    >
      <form onSubmit={handleSave}>
        <div className="flex items-center justify-between border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <h2
            id="settings-dialog-title"
            className="font-serif-botanical text-xl font-semibold text-[#15251D]"
          >
            Cài đặt khu vườn &amp; Kiểm duyệt
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div>
            <label htmlFor="settings-garden-mode" className="block text-sm font-semibold text-[#15251D]">
              Chế độ nuôi trồng mặc định
            </label>
            <select
              id="settings-garden-mode"
              value={gardenMode}
              onChange={(e) => setGardenMode(e.target.value as GardenMode)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4E0D8] bg-white px-3 text-sm text-[#15251D]"
            >
              <option value="mixed">Hỗn hợp cả Cây &amp; Hoa</option>
              <option value="trees">Chỉ trồng Cây</option>
              <option value="flowers">Chỉ trồng Hoa</option>
            </select>
          </div>

          <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#15251D]">
              <KeyRound className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
              Gemini Vision Fallback (Tùy chọn)
            </div>
            <p className="mt-1 text-xs text-[#475D51]">
              Mặc định ứng dụng chạy <strong>100% offline</strong> bằng Apple Vision OCR (macOS) hoặc
              Tesseract + PDF.js cục bộ (Windows). Chỉ cần nhập key nếu bạn muốn lớp dự phòng AI cho
              các trang công thức toán hoặc chữ viết tay quá mờ.
            </p>
            {state.profile.hasGeminiApiKey && !clearKey && (
              <div className="mt-2 flex items-center justify-between rounded-xl bg-[#E7EFE9] px-3 py-2 text-xs text-[#1E6B45]">
                <span>Đã lưu key: {state.profile.maskedGeminiKey}</span>
                <button
                  type="button"
                  onClick={() => setClearKey(true)}
                  className="font-semibold underline"
                >
                  Xóa key
                </button>
              </div>
            )}
            <label htmlFor="gemini-key-input" className="mt-3 block text-xs font-medium text-[#15251D]">
              Cập nhật Gemini API Key mới
            </label>
            <input
              id="gemini-key-input"
              type="password"
              value={apiKeyInput}
              onChange={(e) => {
                setApiKeyInput(e.target.value);
                setClearKey(false);
              }}
              placeholder="AIza..."
              autoComplete="off"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D4E0D8] bg-white px-3 text-sm"
            />
          </div>

          <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#15251D]">
                <HardDrive className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                Lưu trữ cục bộ độc lập trên máy này
              </div>
              {typeof window !== "undefined" && window.cloudGardenDesktop?.isDesktop && (
                <button
                  type="button"
                  onClick={() => {
                    window.cloudGardenDesktop?.openEvidenceFolder().catch(() => {});
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-white px-3 text-xs font-semibold text-[#1E6B45] hover:border-[#1E6B45]"
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Mở thư mục tài liệu
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-[#475D51]">
              Tài liệu và cơ sở dữ liệu chỉ nằm trên máy tính hiện tại, không đồng bộ hay đẩy về
              máy chủ chung.
            </p>
            <dl className="mt-2.5 space-y-1.5 text-[11px] text-[#475D51]">
              <div>
                <dt className="font-semibold text-[#15251D]">Thư mục tài liệu:</dt>
                <dd className="mt-0.5 font-mono break-all text-[#1E6B45]">
                  {state.storage.evidenceDir}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#15251D]">Cơ sở dữ liệu SQLite:</dt>
                <dd className="mt-0.5 font-mono break-all text-[#475D51]">
                  {state.storage.dbPath}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#15251D]">Bộ nhận diện offline:</dt>
                <dd className="mt-0.5 font-mono text-[#475D51]">{state.storage.ocrEngine}</dd>
              </div>
            </dl>
          </div>

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl bg-[#E7EFE9] px-3.5 py-2.5 text-xs font-medium text-[#1E6B45]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Đã lưu cài đặt.
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#D4E0D8] bg-white px-4 text-sm font-semibold text-[#15251D]"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-xl bg-[#1E6B45] px-5 text-sm font-semibold text-white hover:bg-[#165335]"
          >
            {saving ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
