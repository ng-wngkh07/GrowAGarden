"use client";

import { useEffect, useRef } from "react";
import { X, Calendar, Clock, BookOpen, ExternalLink } from "lucide-react";
import type { MaturePlant } from "@/lib/types";
import { PlantArtwork } from "./PlantArtwork";

interface MaturePlantJournalDialogProps {
  plant: MaturePlant | null;
  onClose: () => void;
}

export function MaturePlantJournalDialog({ plant, onClose }: MaturePlantJournalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (plant && !dialog.open) {
      dialog.showModal();
    } else if (!plant && dialog.open) {
      dialog.close();
    }
  }, [plant]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mature-plant-journal-title"
      onCancel={() => onClose()}
      className="w-[min(640px,calc(100vw-2rem))]"
    >
      {plant && (
        <div>
          <div className="flex items-start justify-between gap-4 border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-5">
            <div>
              <h2
                id="mature-plant-journal-title"
                className="font-serif-botanical text-xl font-semibold text-[#15251D]"
              >
                Nhật ký sinh trưởng — {plant.species.name}
              </h2>
              <p className="text-xs italic text-[#475D51]">{plant.species.latinName}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng nhật ký cây"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-5 p-6">
            <div className="flex flex-col items-center gap-4 rounded-2xl bg-[#F3F6F3] p-4 sm:flex-row">
              <PlantArtwork
                species={plant.species}
                level={5}
                size={120}
                goldenAura={plant.goldenCount > 0}
              />
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center gap-2 text-[#15251D]">
                  <Calendar className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  <span>
                    Trồng ngày: {new Date(plant.plantedAt).toLocaleDateString("vi-VN")} → Đạt tối
                    đa:{" "}
                    {plant.maturedAt
                      ? new Date(plant.maturedAt).toLocaleDateString("vi-VN")
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#15251D]">
                  <Clock className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  <span>
                    Tổng thời gian nuôi cây: {plant.totalMinutes} phút · Trái Vàng:{" "}
                    {plant.goldenCount} lần
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {plant.subjects.map((subj) => (
                    <span
                      key={subj}
                      className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#1E6B45]"
                    >
                      {subj}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#15251D]">
                <BookOpen className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                Bằng chứng kiến thức đã nuôi lớn cây này ({plant.evidenceFiles.length})
              </h3>
              {plant.evidenceFiles.length === 0 ? (
                <p className="mt-2 text-xs text-[#475D51]">
                  Cây trưởng thành từ phần XP dư chuyển tiếp.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {plant.evidenceFiles.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#D4E0D8] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#15251D]">{ev.stored_name}</div>
                        <div className="text-[#475D51]">
                          Môn: {ev.normalized_subject} · {ev.char_count} ký tự
                        </div>
                      </div>
                      <a
                        href={`/api/evidence/file?id=${encodeURIComponent(ev.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#E7EFE9] px-3 py-1 font-semibold text-[#1E6B45]"
                      >
                        Xem
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
