"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  ShieldCheck,
  CheckCircle2,
  HardDrive,
  FolderOpen,
  Cpu,
  HelpCircle,
  RefreshCw,
  Download,
  Sliders,
} from "lucide-react";
import type { UpdateCheckResult } from "@/lib/app-updater";
import type { GraphicsQuality, XpAllocationMode } from "@/lib/db";
import type { GardenMode } from "@/lib/plants";
import type { AppState } from "@/lib/types";

interface SettingsDialogProps {
  open: boolean;
  state: AppState;
  gpuInfo?: { tier: string; gpuName: string } | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onReplayTutorial: () => void;
}

export function SettingsDialog({
  open,
  state,
  gpuInfo,
  onClose,
  onSaved,
  onReplayTutorial,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [gardenMode, setGardenMode] = useState<GardenMode>(state.profile.gardenMode);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(
    state.profile.graphicsQuality
  );
  const [xpAllocationMode, setXpAllocationMode] = useState<XpAllocationMode>(
    state.profile.xpAllocationMode
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckResult, setUpdateCheckResult] = useState<UpdateCheckResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setGardenMode(state.profile.gardenMode);
    setGraphicsQuality(state.profile.graphicsQuality);
    setXpAllocationMode(state.profile.xpAllocationMode);
  }, [state.profile.gardenMode, state.profile.graphicsQuality, state.profile.xpAllocationMode]);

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
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gardenMode, graphicsQuality, xpAllocationMode }),
      });
      if (res.ok) {
        setSavedNotice(true);
        await onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCheckUpdateNow = async () => {
    setCheckingUpdate(true);
    try {
      const res = await fetch("/api/updates/check?force=1", { cache: "no-store" });
      if (res.ok) {
        setUpdateCheckResult((await res.json()) as UpdateCheckResult);
      }
    } catch {
      setUpdateCheckResult(null);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleOpenExternal = (url: string) => {
    if (typeof window !== "undefined" && window.cloudGardenDesktop?.openExternal) {
      window.cloudGardenDesktop.openExternal(url).catch(() => {
        window.open(url, "_blank", "noopener,noreferrer");
      });
      return;
    }
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-dialog-title"
      onCancel={() => onClose()}
      className="w-[min(560px,calc(100vw-2rem))]"
    >
      <form onSubmit={handleSave}>
        <div className="flex items-center justify-between border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <h2
            id="settings-dialog-title"
            className="font-serif-botanical text-xl font-semibold text-[#15251D]"
          >
            Cài đặt Khu Vườn, Đồ Họa 3D &amp; Bảo Mật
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

        <div className="max-h-[72dvh] space-y-4 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-garden-mode"
                className="block text-xs font-semibold text-[#15251D]"
              >
                Chế độ hạt giống rừng cây
              </label>
              <select
                id="settings-garden-mode"
                value={gardenMode}
                onChange={(e) => setGardenMode(e.target.value as GardenMode)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4E0D8] bg-white px-3 text-sm text-[#15251D]"
              >
                <option value="mixed">Hỗn hợp Cây &amp; Hoa</option>
                <option value="trees">Chỉ trồng Cây</option>
                <option value="flowers">Chỉ trồng Hoa</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-graphics-quality"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#15251D]"
              >
                <Cpu className="h-3.5 w-3.5 text-[#1E6B45]" aria-hidden="true" />
                Chất lượng đồ họa 3D (GPU)
              </label>
              <select
                id="settings-graphics-quality"
                value={graphicsQuality}
                onChange={(e) => setGraphicsQuality(e.target.value as GraphicsQuality)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4E0D8] bg-white px-3 text-sm text-[#15251D]"
              >
                <option value="auto">Tự động theo phần cứng GPU</option>
                <option value="low">Nhẹ (Tiết kiệm GPU)</option>
                <option value="medium">Trung bình (Bloom + Bóng 1K)</option>
                <option value="high">Cao (Bloom + Bóng 2K + Cỏ dày)</option>
                <option value="ultra">Siêu nét Ultra (Bóng 4K + DPR 2x)</option>
              </select>
            </div>
          </div>

          {gpuInfo && (
            <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] px-4 py-2.5 text-xs text-[#475D51]">
              GPU đang dùng: <strong className="text-[#15251D]">{gpuInfo.gpuName}</strong> · Mức
              render hiện tại: <strong className="uppercase text-[#1E6B45]">{gpuInfo.tier}</strong>
            </div>
          )}

          <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
            <label
              htmlFor="settings-xp-allocation"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#15251D]"
            >
              <Sliders className="h-3.5 w-3.5 text-[#1E6B45]" aria-hidden="true" />
              Chế độ phân bổ XP mặc định
            </label>
            <select
              id="settings-xp-allocation"
              value={xpAllocationMode}
              onChange={(e) => setXpAllocationMode(e.target.value as XpAllocationMode)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4E0D8] bg-white px-3 text-sm text-[#15251D]"
            >
              <option value="focus">Dồn 100% XP vào 1 mô hình đang chọn (có thể đổi mỗi lần nộp)</option>
              <option value="split">Chia đều XP cho các mô hình đã mở khóa chưa đạt tối đa</option>
            </select>
          </div>

          <div className="rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-[#0C4A6E]">
                  Phiên bản v{state.storage.appVersion} &amp; Tự động đồng bộ DB (Schema v
                  {state.storage.schemaVersion})
                </div>
                <p className="mt-0.5 text-xs text-[#0369A1]">
                  DB và tài liệu tách riêng ngoài bộ cài app, tự động sao lưu &amp; nâng cấp cấu trúc khi cập nhật bản mới.
                </p>
              </div>
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={handleCheckUpdateNow}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0284C7] px-3 text-xs font-bold text-white transition hover:bg-[#0369A1] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${checkingUpdate ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>{checkingUpdate ? "Đang kiểm tra..." : "Kiểm tra cập nhật"}</span>
              </button>
            </div>
            {updateCheckResult && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BAE6FD] bg-white px-3 py-2 text-xs">
                {updateCheckResult.offline ? (
                  <span className="text-[#64748B]">
                    Không kết nối được GitHub Releases (ứng dụng vẫn hoạt động bình thường ngoại tuyến).
                  </span>
                ) : updateCheckResult.updateAvailable ? (
                  <>
                    <span className="font-semibold text-[#0C4A6E]">
                      Đã có bản mới v{updateCheckResult.latestVersion}
                      {updateCheckResult.assetName ? ` (${updateCheckResult.assetName})` : ""}!
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenExternal(
                          updateCheckResult.downloadUrl || updateCheckResult.releaseUrl
                        )
                      }
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#0284C7] px-2.5 font-bold text-white hover:bg-[#0369A1]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tải ngay</span>
                    </button>
                  </>
                ) : (
                  <span className="font-medium text-[#1E6B45]">
                    Bạn đang dùng phiên bản mới nhất (v{updateCheckResult.currentVersion}).
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#15251D]">
              <ShieldCheck className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
              Kiểm duyệt AI Gateway &amp; Bảo mật API Key
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#475D51]">
              Ứng dụng <strong>không yêu cầu nhập API key</strong> và <strong>không lưu bất kỳ API key nào</strong> trong mã nguồn hoặc máy khách. Yêu cầu AI đi qua Stateless AI Gateway bảo mật (tự động dự phòng bằng OCR offline nếu mất mạng hoặc chạm giới hạn).
            </p>
            <div className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#E7EFE9] px-3 py-1.5 text-xs font-semibold text-[#1E6B45]">
              Trạng thái:{" "}
              {state.storage.aiGatewayStatus === "configured"
                ? "AI Gateway đang bật (kèm dự phòng OCR offline)"
                : "Chế độ OCR 100% Offline (Gateway chưa gán endpoint ngoài)"}
            </div>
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

          <div className="flex items-center justify-between rounded-2xl border border-[#D4E0D8] bg-white px-4 py-3">
            <span className="text-xs font-medium text-[#475D51]">
              Muốn xem lại hướng dẫn cơ chế Gacha &amp; Quả Cầu?
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onReplayTutorial();
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-[#F3F6F3] px-3 text-xs font-bold text-[#15251D]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#1E6B45]" aria-hidden="true" />
              Xem lại hướng dẫn
            </button>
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
