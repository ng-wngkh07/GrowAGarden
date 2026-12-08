"use client";

import { useState } from "react";
import { Folder, FileText, Search, ExternalLink, Image as ImageIcon } from "lucide-react";
import type { AppState } from "@/lib/types";

interface EvidenceVaultViewProps {
  state: AppState;
}

export function EvidenceVaultView({ state }: EvidenceVaultViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [query, setQuery] = useState("");

  const filteredFiles = state.evidenceFiles.filter((file) => {
    if (selectedSubject !== "all" && file.normalized_subject !== selectedSubject) {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        file.normalized_subject.includes(q) ||
        file.topic.toLowerCase().includes(q) ||
        file.stored_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Subject Folder List */}
      <aside className="rounded-3xl border border-[#D4E0D8] bg-white p-5 lg:col-span-4">
        <h2 className="font-serif-botanical text-xl font-semibold text-[#15251D]">
          Thư mục evidence/
        </h2>
        <p className="mt-1 text-xs text-[#475D51]">
          Tên môn học tự động chuẩn hóa viết thường và gom nhóm theo thư mục.
        </p>

        <ul className="mt-4 space-y-1.5">
          <li>
            <button
              type="button"
              onClick={() => setSelectedSubject("all")}
              className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                selectedSubject === "all"
                  ? "bg-[#E7EFE9] text-[#1E6B45]"
                  : "text-[#15251D] hover:bg-[#F3F6F3]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Folder className="h-4 w-4" aria-hidden="true" />
                Tất cả môn học
              </span>
              <span className="text-xs">{state.evidenceFiles.length}</span>
            </button>
          </li>

          {state.subjects.map((subj) => (
            <li key={subj.name}>
              <button
                type="button"
                onClick={() => setSelectedSubject(subj.name)}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  selectedSubject === subj.name
                    ? "bg-[#E7EFE9] text-[#1E6B45]"
                    : "text-[#15251D] hover:bg-[#F3F6F3]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Folder className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{subj.name}</span>
                </span>
                <span className="shrink-0 text-xs">{subj.fileCount}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Evidence Files List */}
      <section className="rounded-3xl border border-[#D4E0D8] bg-white p-6 lg:col-span-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h3 className="font-serif-botanical text-xl font-semibold text-[#15251D]">
            {selectedSubject === "all"
              ? "Tất cả tài liệu bằng chứng"
              : `evidence/${selectedSubject}/`}
          </h3>

          <div className="relative">
            <label htmlFor="vault-search" className="sr-only">
              Tìm theo môn hoặc chủ đề
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#475D51]"
              aria-hidden="true"
            />
            <input
              id="vault-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm chủ đề hoặc ngày..."
              className="min-h-[44px] w-full rounded-xl border border-[#D4E0D8] bg-[#F8FAF8] pr-3 pl-9 text-sm text-[#15251D] sm:w-64"
            />
          </div>
        </div>

        {filteredFiles.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#D4E0D8] bg-[#F8FAF8] p-8 text-center">
            <p className="text-sm font-medium text-[#15251D]">Chưa có tài liệu nào khớp bộ lọc</p>
            <p className="mt-1 text-xs text-[#475D51]">
              Hoàn thành một buổi học và nộp ghi chép để tạo kho lưu trữ kiến thức theo môn học.
            </p>
          </div>
        ) : (
          <ul className="mt-5 space-y-2.5">
            {filteredFiles.map((file) => {
              const isImage = file.mime_type.startsWith("image/");
              return (
                <li
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4E0D8] px-4 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7EFE9] text-[#1E6B45]">
                      {isImage ? (
                        <ImageIcon className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#15251D]">
                        {file.stored_name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#475D51]">
                        <span className="font-mono text-[#1E6B45]">
                          evidence/{file.relative_path}
                        </span>
                        <span>·</span>
                        <span>{file.char_count} ký tự</span>
                      </div>
                    </div>
                  </div>

                  <a
                    href={`/api/evidence/file?id=${encodeURIComponent(file.id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-[#F3F6F3] px-3.5 py-1.5 text-xs font-semibold text-[#15251D] hover:border-[#1E6B45] hover:text-[#1E6B45]"
                  >
                    Mở file
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
