"use client";

import { useState } from "react";
import { Sparkles, ArrowRight, CheckCircle2, Sprout, Orbit } from "lucide-react";
import type { CatalogItem } from "@/lib/catalog";
import { Preview3DStage } from "./Preview3DStage";

interface OnboardingTutorialProps {
  open: boolean;
  onCompleted: () => Promise<void>;
  onOpenCollection: () => void;
}

export function OnboardingTutorial({
  open,
  onCompleted,
  onOpenCollection,
}: OnboardingTutorialProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pulling, setPulling] = useState(false);
  const [pulledItem, setPulledItem] = useState<CatalogItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleTutorialPull = async () => {
    setPulling(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/gacha/pull", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTutorial: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể thực hiện lượt quay tân thủ.");
        return;
      }
      setPulledItem(data.pull?.item ?? null);
      await onCompleted();
    } catch {
      setErrorMsg("Lỗi kết nối khi triệu hồi phần thưởng tân thủ.");
    } finally {
      setPulling(false);
    }
  };

  const handleFinish = async () => {
    await fetch("/api/tutorial/complete", { method: "POST" }).catch(() => {});
    await onCompleted();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <div className="w-[min(640px,100%)] overflow-hidden rounded-3xl border border-[#D4E0D8] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1E6B45] text-white">
              <Orbit className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="tutorial-title" className="font-serif-botanical text-lg font-bold text-[#15251D]">
                Hướng dẫn Tân Thủ — Vườn Tri Thức 3D
              </h2>
              <p className="text-xs text-[#475D51]">Bước {step} / 3</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="text-xs font-semibold text-[#475D51] hover:text-[#15251D]"
          >
            Bỏ qua
          </button>
        </div>

        <div className="p-6">
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="font-serif-botanical text-xl font-semibold text-[#15251D]">
                Học tập thật — Nuôi bạn đồng hành 3D — Mở khóa Gacha
              </h3>
              <p className="text-sm leading-relaxed text-[#475D51]">
                Mỗi phiên học tập hợp lệ kèm ghi chép (ảnh viết tay, PDF, Word, text) sẽ cộng XP
                cho nhân vật hoặc cây bạn đang trang bị (5 cấp tiến hóa 3D).
              </p>
              <ul className="space-y-2 rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4 text-xs text-[#15251D]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  Đạt <strong>Cấp 5 tối đa</strong>: Kích hoạt chiêu thức 3D đặc trưng &amp; nhận{" "}
                  <strong>+1 Quả Cầu Tri Thức</strong>.
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  Tích lũy <strong>mỗi 5 giờ học</strong>: Tự động thưởng thêm{" "}
                  <strong>+1 Quả Cầu</strong> để quay nhân vật Anime, Cây, Hoa &amp; Cảnh quan 3D!
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  Toàn bộ tài liệu cá nhân chỉ lưu cục bộ độc lập ngay trên máy tính của bạn.
                </li>
              </ul>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E6B45] px-5 text-sm font-semibold text-white hover:bg-[#165335]"
                >
                  Tiếp tục nhận lượt Gacha miễn phí
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5 text-center">
              <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#FEF5DF] px-3 py-1 text-xs font-bold text-[#8A5A00]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Quà Tân Thủ: 1 Lượt Gacha Miễn Phí
              </div>

              {!pulledItem ? (
                <>
                  <h3 className="font-serif-botanical text-xl font-semibold text-[#15251D]">
                    Mở khóa hạt giống khởi đầu cho khu vườn
                  </h3>
                  <p className="mx-auto max-w-md text-sm text-[#475D51]">
                    Lần triệu hồi đầu tiên sẽ luôn mở khóa một loài cây khởi đầu 3D để bạn bắt đầu
                    vườn ươm và tích lũy quả cầu mở khóa các nhân vật Anime!
                  </p>
                  {errorMsg && (
                    <p className="rounded-xl bg-[#FEF3F2] px-4 py-2 text-xs text-[#B42318]">
                      {errorMsg}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={pulling}
                    onClick={handleTutorialPull}
                    className="mx-auto inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#1E6B45] to-[#2E8B57] px-6 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] disabled:opacity-60"
                  >
                    <Sprout className="h-5 w-5" aria-hidden="true" />
                    {pulling ? "Đang triệu hồi 3D..." : "Quay Gacha Miễn Phí Ngay"}
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center space-y-4">
                  <Preview3DStage itemId={pulledItem.id} level={5} interactive size={210} />
                  <div>
                    <span className="rounded-full bg-[#E7EFE9] px-3 py-1 text-xs font-bold text-[#1E6B45]">
                      Đã mở khóa &amp; Trang bị khởi đầu
                    </span>
                    <h4 className="mt-2 font-serif-botanical text-xl font-bold text-[#15251D]">
                      {pulledItem.name}
                    </h4>
                    <p className="mt-1 text-xs text-[#475D51]">{pulledItem.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E6B45] px-5 text-sm font-semibold text-white"
                  >
                    Bước cuối
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h3 className="font-serif-botanical text-xl font-semibold text-[#15251D]">
                Bạn đã sẵn sàng chinh phục bộ sưu tập 3D!
              </h3>
              <p className="text-sm text-[#475D51]">
                Bạn vẫn còn sẵn <strong>Quả Cầu Tri Thức</strong> tặng kèm để thử quay ngay nhân vật
                Anime, Hoa hoặc Cảnh quan 3D đầu tiên, hoặc bắt đầu học ngay để tích XP.
              </p>
              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await handleFinish();
                    onOpenCollection();
                  }}
                  className="min-h-[44px] rounded-xl border border-[#D4E0D8] bg-[#F3F6F3] px-4 text-sm font-semibold text-[#15251D]"
                >
                  Xem Bộ sưu tập 3D
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="min-h-[44px] rounded-xl bg-[#1E6B45] px-5 text-sm font-semibold text-white"
                >
                  Bắt đầu vào Vườn Mây
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
