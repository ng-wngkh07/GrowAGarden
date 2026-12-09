"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
  FolderOpen,
  FileText,
  Sparkles,
} from "lucide-react";
import type { XpAllocationMode } from "@/lib/db";
import type {
  SerializedCollectionItem,
  SessionCompleteResponse,
  SubjectSummary,
} from "@/lib/types";

interface StagedFileDraft {
  stagedId: string;
  originalName: string;
  fileSize: number;
  method: string;
  charCount: number;
  previewText: string;
}

interface QueuedSubject {
  id: string;
  subjectName: string;
  normalizedPreview: string;
  topic: string;
  files: StagedFileDraft[];
}

interface EvidenceSubmitDialogProps {
  open: boolean;
  sessionId: string | null;
  sessionStartedAt: string | null;
  existingSubjects: SubjectSummary[];
  collection: SerializedCollectionItem[];
  activeCompanionId: string | null;
  defaultXpAllocationMode: XpAllocationMode;
  onClose: () => void;
  onCompleted: (result: SessionCompleteResponse) => void;
}

function previewNormalizedSubject(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\/\\:*?"<>|\x00-\x1F]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^\.+|\.+$/g, "")
    .trim();
}

function previewFilename(topic: string): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = String(now.getFullYear());
  const cleanTopic =
    topic
      .trim()
      .replace(/[\/\\:*?"<>|\x00-\x1F]/g, " ")
      .replace(/\s+/g, " ")
      .slice(0, 100)
      .trim() || "<chủ đề học>";
  return `${dd}-${mm}-${yyyy} - ${cleanTopic}`;
}

function formatMethodLabel(method: string): string {
  switch (method) {
    case "apple-vision":
      return "Apple Vision OCR";
    case "pdf-text-layer":
      return "PDF Text";
    case "fast-path-docx":
      return "Word Text";
    case "gemini-vision-fallback":
      return "AI Vision";
    default:
      return "Text Layer";
  }
}

export function EvidenceSubmitDialog({
  open,
  sessionId,
  sessionStartedAt,
  existingSubjects,
  collection,
  activeCompanionId,
  defaultXpAllocationMode,
  onClose,
  onCompleted,
}: EvidenceSubmitDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const subjectInputRef = useRef<HTMLInputElement>(null);

  const allocatableItems = collection.filter((item) => item.category !== "biome");
  const nonMaxItems = allocatableItems.filter((item) => !item.isMax);

  const [subjectName, setSubjectName] = useState("");
  const [topic, setTopic] = useState("");
  const [draftFiles, setDraftFiles] = useState<StagedFileDraft[]>([]);
  const [queuedSubjects, setQueuedSubjects] = useState<QueuedSubject[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fileFeedback, setFileFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [adjustedEndTime, setAdjustedEndTime] = useState<string>("");
  const [xpAllocationMode, setXpAllocationMode] = useState<XpAllocationMode>(
    defaultXpAllocationMode
  );
  const [targetCompanionId, setTargetCompanionId] = useState<string>(
    activeCompanionId ?? allocatableItems[0]?.itemId ?? ""
  );

  useEffect(() => {
    if (open) {
      setXpAllocationMode(defaultXpAllocationMode);
      setTargetCompanionId(activeCompanionId ?? allocatableItems[0]?.itemId ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultXpAllocationMode, activeCompanionId]);

  const isLongSession = sessionStartedAt
    ? Date.now() - new Date(sessionStartedAt).getTime() >= 480 * 60_000
    : false;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setFileFeedback(null);
    setFormError(null);

    const files = Array.from(fileList);
    const rejectedMessages: string[] = [];
    let acceptedCount = 0;

    for (const file of files) {
      const formData = new FormData();
      formData.append("file", file);

      try {
        const res = await fetch("/api/evidence/validate", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();

        if (!res.ok || !data.valid) {
          rejectedMessages.push(`${file.name}: ${data.error || "File không hợp lệ."}`);
          continue;
        }

        acceptedCount += 1;
        setDraftFiles((prev) => [
          ...prev,
          {
            stagedId: data.stagedId,
            originalName: data.originalName,
            fileSize: data.fileSize,
            method: data.method,
            charCount: data.charCount,
            previewText: data.previewText,
          },
        ]);
      } catch {
        rejectedMessages.push(`${file.name}: Lỗi kết nối khi kiểm tra file.`);
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    if (rejectedMessages.length > 0) {
      setFileFeedback({
        type: "error",
        message: rejectedMessages.join(" | "),
      });
    } else if (acceptedCount > 0) {
      setFileFeedback({
        type: "success",
        message: `Đã kiểm tra và chấp nhận ${acceptedCount} tài liệu có nội dung chữ viết.`,
      });
    }
    setUploading(false);
  };

  const handleRemoveDraftFile = async (stagedId: string) => {
    setDraftFiles((prev) => prev.filter((f) => f.stagedId !== stagedId));
    await fetch(`/api/evidence/staged/${stagedId}`, { method: "DELETE" }).catch(() => {});
  };

  const handleAddSubjectToQueue = () => {
    setFormError(null);
    const normalized = previewNormalizedSubject(subjectName);
    if (!normalized) {
      setFormError("Vui lòng nhập tên môn học hợp lệ.");
      subjectInputRef.current?.focus();
      return;
    }
    if (!topic.trim()) {
      setFormError("Vui lòng nhập chủ đề / bài học cho môn này.");
      return;
    }
    if (draftFiles.length === 0) {
      setFormError("Cần đính kèm ít nhất 1 tài liệu viết tay hoặc ghi chép hợp lệ cho môn này.");
      return;
    }

    setQueuedSubjects((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        subjectName: subjectName.trim(),
        normalizedPreview: normalized,
        topic: topic.trim(),
        files: draftFiles,
      },
    ]);

    setSubjectName("");
    setTopic("");
    setDraftFiles([]);
    setFileFeedback(null);
  };

  const handleRemoveQueuedSubject = async (item: QueuedSubject) => {
    setQueuedSubjects((prev) => prev.filter((q) => q.id !== item.id));
    for (const f of item.files) {
      await fetch(`/api/evidence/staged/${f.stagedId}`, { method: "DELETE" }).catch(() => {});
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId) return;
    setFormError(null);

    const payloadSubjects = [...queuedSubjects];

    // Automatically include current draft if user filled it out without clicking "Thêm môn"
    if (subjectName.trim() || topic.trim() || draftFiles.length > 0) {
      const normalized = previewNormalizedSubject(subjectName);
      if (!normalized || !topic.trim() || draftFiles.length === 0) {
        setFormError(
          "Môn đang nhập dở chưa đủ tên môn, chủ đề và tài liệu hợp lệ. Hãy hoàn tất hoặc xóa bớt trước khi xác nhận gửi."
        );
        return;
      }
      payloadSubjects.push({
        id: "current-draft",
        subjectName: subjectName.trim(),
        normalizedPreview: normalized,
        topic: topic.trim(),
        files: draftFiles,
      });
    }

    if (payloadSubjects.length === 0) {
      setFormError("Cần ít nhất 1 môn học kèm bằng chứng ghi chép để kết thúc buổi học.");
      return;
    }

    setSubmitting(true);
    try {
      let adjustedEndedAt: string | undefined;
      if (isLongSession && adjustedEndTime) {
        const [hh, mm] = adjustedEndTime.split(":").map(Number);
        const dt = new Date();
        dt.setHours(hh, mm, 0, 0);
        adjustedEndedAt = dt.toISOString();
      }

      const res = await fetch(`/api/sessions/${sessionId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adjustedEndedAt,
          xpAllocationMode,
          targetCompanionId: xpAllocationMode === "focus" ? targetCompanionId : undefined,
          subjects: payloadSubjects.map((s) => ({
            subjectName: s.subjectName,
            topic: s.topic,
            stagedFileIds: s.files.map((f) => f.stagedId),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Không thể xác nhận hoàn tất buổi học.");
        return;
      }

      setSubjectName("");
      setTopic("");
      setDraftFiles([]);
      setQueuedSubjects([]);
      setFileFeedback(null);
      onCompleted(data as SessionCompleteResponse);
    } catch {
      setFormError("Lỗi kết nối khi gửi tài liệu bằng chứng.");
    } finally {
      setSubmitting(false);
    }
  };

  const normalizedPreview = previewNormalizedSubject(subjectName);
  const folderExists = existingSubjects.some((s) => s.name === normalizedPreview);

  const uniqueQueuedSet = new Set(queuedSubjects.map((q) => q.normalizedPreview));
  if (normalizedPreview && draftFiles.length > 0 && topic.trim()) {
    uniqueQueuedSet.add(normalizedPreview);
  }
  const uniqueCount = uniqueQueuedSet.size;
  const projectedBonus = uniqueCount >= 3 ? 90 : uniqueCount === 2 ? 40 : 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="evidence-dialog-title"
      onCancel={(e) => {
        if (submitting || uploading) {
          e.preventDefault();
          return;
        }
        onClose();
      }}
      className="w-[min(760px,calc(100vw-2rem))]"
    >
      <form onSubmit={handleFinalSubmit} className="flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-5">
          <div>
            <h2
              id="evidence-dialog-title"
              className="font-serif-botanical text-xl font-semibold text-[#15251D]"
            >
              Nộp bản ghi chép kiến thức hôm nay
            </h2>
            <p className="mt-1 text-sm text-[#475D51]">
              Thêm từng môn học, chủ đề và tài liệu viết tay. Bạn có thể thêm nhiều môn trong cùng
              một buổi học trước khi nhấn xác nhận.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại nộp bài"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51] hover:text-[#15251D]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {isLongSession && (
            <div className="rounded-2xl border border-[#F5B731]/50 bg-[#FEF5DF] p-4 text-sm text-[#7A4F04]">
              <div className="font-semibold">Phiên học dài hơn 8 giờ</div>
              <p className="mt-1 text-xs">
                Nếu bạn quên bấm kết thúc sớm, có thể nhập lại giờ kết thúc thực tế bên dưới (hoặc
                để trống để tính đến hiện tại).
              </p>
              <label htmlFor="adjusted-end-time" className="mt-2 block text-xs font-medium">
                Giờ kết thúc thực tế (tùy chọn)
              </label>
              <input
                id="adjusted-end-time"
                type="time"
                value={adjustedEndTime}
                onChange={(e) => setAdjustedEndTime(e.target.value)}
                className="mt-1 min-h-[44px] rounded-xl border border-[#D4E0D8] bg-white px-3 text-sm text-[#15251D]"
              />
            </div>
          )}

          {/* Queued subjects */}
          {queuedSubjects.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#15251D]">
                  Các môn đã sẵn sàng gửi ({queuedSubjects.length})
                </h3>
                {projectedBonus > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E7EFE9] px-3 py-1 text-xs font-semibold text-[#1E6B45]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Thưởng đa môn: +{projectedBonus} XP
                  </span>
                )}
              </div>
              <ul className="space-y-2">
                {queuedSubjects.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#15251D]">{item.subjectName}</span>
                        <span className="rounded-lg bg-[#E7EFE9] px-2 py-0.5 text-xs text-[#1E6B45]">
                          evidence/{item.normalizedPreview}/
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#475D51]">
                        Chủ đề: {item.topic} · {item.files.length} tài liệu hợp lệ
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveQueuedSubject(item)}
                      aria-label={`Xóa môn ${item.subjectName}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#475D51] hover:bg-[#FEF3F2] hover:text-[#B42318]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Subject Builder Box */}
          <div className="space-y-4 rounded-2xl border border-[#D4E0D8] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#15251D]">
                Nhập môn học &amp; đính kèm tài liệu
              </h3>
              <span className="text-xs text-[#475D51]">
                Kiểm tra file rỗng &amp; chữ viết ngay khi chọn
              </span>
            </div>

            {existingSubjects.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#475D51]">Môn đã có:</span>
                {existingSubjects.slice(0, 8).map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSubjectName(s.name)}
                    className="min-h-[32px] rounded-full border border-[#D4E0D8] bg-[#F3F6F3] px-3 text-xs font-medium text-[#15251D] hover:border-[#1E6B45]"
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="subject-name-input"
                  className="block text-sm font-medium text-[#15251D]"
                >
                  Tên môn học <span aria-hidden="true" className="text-[#B42318]">*</span>
                </label>
                <input
                  ref={subjectInputRef}
                  id="subject-name-input"
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Ví dụ: Toán Cao Cấp"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4E0D8] px-3.5 text-base text-[#15251D]"
                />
                {normalizedPreview && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[#475D51]">
                    <FolderOpen className="h-3.5 w-3.5 text-[#1E6B45]" aria-hidden="true" />
                    <span>
                      Thư mục:{" "}
                      <code className="rounded bg-[#F3F6F3] px-1 text-[#15251D]">
                        evidence/{normalizedPreview}/
                      </code>{" "}
                      ({folderExists ? "đã có — sẽ thêm vào" : "chưa có — sẽ tạo mới"})
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="topic-name-input"
                  className="block text-sm font-medium text-[#15251D]"
                >
                  Chủ đề / bài học <span aria-hidden="true" className="text-[#B42318]">*</span>
                </label>
                <input
                  id="topic-name-input"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Ví dụ: Đạo hàm và Tích phân"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D4E0D8] px-3.5 text-base text-[#15251D]"
                />
                <p className="mt-1.5 flex items-center gap-1 text-xs text-[#475D51]">
                  <FileText className="h-3.5 w-3.5 text-[#1E6B45]" aria-hidden="true" />
                  <span className="truncate">Tên file: {previewFilename(topic)}</span>
                </p>
              </div>
            </div>

            {/* File upload dropzone */}
            <div>
              <label
                htmlFor="evidence-file-picker"
                className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D4E0D8] bg-[#F8FAF8] px-4 py-5 text-center transition hover:border-[#1E6B45] hover:bg-[#E7EFE9]/40"
              >
                {uploading ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-[#1E6B45]">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Đang kiểm tra file rỗng &amp; nhận diện chữ viết...</span>
                  </div>
                ) : (
                  <>
                    <Upload className="h-6 w-6 text-[#1E6B45]" aria-hidden="true" />
                    <span className="mt-2 text-sm font-semibold text-[#15251D]">
                      Chọn hoặc thả nhiều tài liệu ghi chép vào đây
                    </span>
                    <span className="mt-1 text-xs text-[#475D51]">
                      Hỗ trợ ảnh viết tay (.jpg, .png, .webp, .heic) và tài liệu (.pdf, .docx, .txt,
                      .md)
                    </span>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  id="evidence-file-picker"
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,.heic,.pdf,.docx,.txt,.md"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>

              {fileFeedback && (
                <div
                  role={fileFeedback.type === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`mt-3 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                    fileFeedback.type === "error"
                      ? "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]"
                      : "border-[#B7DFC7] bg-[#E7EFE9] text-[#1E6B45]"
                  }`}
                >
                  {fileFeedback.type === "error" ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{fileFeedback.message}</span>
                </div>
              )}

              {draftFiles.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {draftFiles.map((f) => (
                    <li
                      key={f.stagedId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#B7DFC7] bg-[#F3F6F3] px-3.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-semibold text-[#15251D]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#1E6B45]" aria-hidden="true" />
                          <span className="truncate">{f.originalName}</span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#1E6B45]">
                            {formatMethodLabel(f.method)} · {f.charCount} ký tự
                          </span>
                        </div>
                        {f.previewText && (
                          <p className="mt-0.5 truncate text-[#475D51]">{f.previewText}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDraftFile(f.stagedId)}
                        aria-label={`Gỡ file ${f.originalName}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#475D51] hover:bg-white hover:text-[#B42318]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddSubjectToQueue}
                disabled={uploading || submitting}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1E6B45] bg-[#E7EFE9] px-4 py-2 text-sm font-semibold text-[#1E6B45] transition hover:bg-[#d8e8dc]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Thêm môn này vào danh sách
              </button>
            </div>

            {allocatableItems.length > 0 && (
              <div className="space-y-3 rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
                <div className="text-xs font-bold text-[#15251D]">
                  Phân bổ XP nhận được sau buổi học
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setXpAllocationMode("focus")}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      xpAllocationMode === "focus"
                        ? "border-[#1E6B45] bg-[#E7EFE9] text-[#15251D]"
                        : "border-[#D4E0D8] bg-white text-[#475D51] hover:border-[#1E6B45]/50"
                    }`}
                  >
                    <div className="font-bold">Dồn 100% XP vào 1 mô hình</div>
                    <div className="mt-0.5 text-[11px] opacity-85">
                      Ưu tiên lên cấp nhanh 1 nhân vật hoặc cây/hoa bạn chọn
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setXpAllocationMode("split")}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      xpAllocationMode === "split"
                        ? "border-[#1E6B45] bg-[#E7EFE9] text-[#15251D]"
                        : "border-[#D4E0D8] bg-white text-[#475D51] hover:border-[#1E6B45]/50"
                    }`}
                  >
                    <div className="font-bold">
                      Chia đều cho các mô hình ({nonMaxItems.length || allocatableItems.length})
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-85">
                      {nonMaxItems.length > 0
                        ? `Chia đều cho ${nonMaxItems.length} mô hình chưa đạt Lv.5`
                        : "Tất cả đều tối đa · chia đều toàn bộ bộ sưu tập"}
                    </div>
                  </button>
                </div>

                {xpAllocationMode === "focus" && (
                  <div>
                    <label
                      htmlFor="xp-target-companion"
                      className="block text-[11px] font-semibold text-[#475D51]"
                    >
                      Chọn mô hình nhận XP
                    </label>
                    <select
                      id="xp-target-companion"
                      value={targetCompanionId}
                      onChange={(e) => setTargetCompanionId(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D4E0D8] bg-white px-3 text-xs font-semibold text-[#15251D]"
                    >
                      {allocatableItems.map((item) => (
                        <option key={item.itemId} value={item.itemId}>
                          {item.item.name} — Lv.{item.level}/5 ({item.xp}/{item.xpRequired} XP)
                          {item.itemId === activeCompanionId ? " · Đang chọn" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <span className="text-xs text-[#475D51]">
            {uniqueCount > 0
              ? `Tổng cộng ${uniqueCount} môn hợp lệ · Thưởng nhiệm vụ: +${projectedBonus} XP`
              : "Cần ít nhất 1 môn và 1 tài liệu hợp lệ"}
          </span>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting || uploading}
              className="min-h-[44px] rounded-xl border border-[#D4E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#15251D]"
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E6B45] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#165335] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Đang lưu &amp; chấm điểm...
                </>
              ) : (
                "Kết thúc & xác nhận gửi"
              )}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
