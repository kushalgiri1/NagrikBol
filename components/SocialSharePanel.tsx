"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, ShieldIcon } from "@/components/Icons";
import { CATEGORY_LABELS, STATUS_LABELS, formatDate } from "@/lib/labels";
import type { Category, Status } from "@/lib/types";

function renderShareCardPng(opts: {
  id: string;
  category: string;
  area: string;
  statusLabel: string;
  updatedDate: string;
  description: string;
}): Promise<Blob | null> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      resolve(null);
      return;
    }

    // Cream paper background
    ctx.fillStyle = "#f7f5ef";
    ctx.fillRect(0, 0, 1080, 1080);

    // Top navy header band
    ctx.fillStyle = "#0d1b3e";
    ctx.fillRect(0, 0, 1080, 210);

    ctx.fillStyle = "#fffefb";
    ctx.font = "bold 46px system-ui, sans-serif";
    ctx.fillText("NagrikBol", 72, 95);

    ctx.fillStyle = "#d9ceff";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.fillText("CITIZEN CIVIC ACCOUNTABILITY CARD", 72, 145);

    // Violet ID pill
    ctx.fillStyle = "#6b46ff";
    ctx.fillRect(72, 260, 340, 56);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px monospace";
    ctx.fillText(opts.id, 96, 298);

    // Issue Category
    ctx.fillStyle = "#0d1b3e";
    ctx.font = "bold 52px system-ui, sans-serif";
    ctx.fillText(opts.category, 72, 400);

    // Area & Status
    ctx.fillStyle = "#4c5670";
    ctx.font = "600 30px system-ui, sans-serif";
    ctx.fillText(`Area: ${opts.area}`, 72, 465);
    ctx.fillText(`Status: ${opts.statusLabel}`, 72, 515);
    ctx.fillText(`Last updated: ${opts.updatedDate}`, 72, 565);

    // Divider
    ctx.strokeStyle = "#e6e0d4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(72, 615);
    ctx.lineTo(1008, 615);
    ctx.stroke();

    // Description wrapped
    ctx.fillStyle = "#0d1b3e";
    ctx.font = "32px system-ui, sans-serif";
    const words = opts.description.slice(0, 240).split(/\s+/);
    let line = "";
    let y = 685;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 920) {
        ctx.fillText(line, 72, y);
        line = w;
        y += 46;
        if (y > 900) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 900) ctx.fillText(line, 72, y);

    // Footer
    ctx.fillStyle = "#7a829a";
    ctx.font = "24px system-ui, sans-serif";
    ctx.fillText(
      "Factual civic status · Personal details excluded · #NagrikBol #CivicAccountability",
      72,
      1005,
    );

    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export function SocialSharePanel({
  complaintId,
  category,
  ward,
  location,
  status,
  updatedAt,
  description,
  isOverdue,
}: {
  complaintId: string;
  category: Category;
  ward: string | null;
  location: string;
  status: Status;
  updatedAt: string;
  description: string;
  isOverdue: boolean;
}) {
  const isEligible =
    isOverdue ||
    status === "awaiting_verification" ||
    status === "disputed" ||
    status === "under_review" ||
    status === "reopened";

  const publicArea = ward || location.split(",")[0]?.trim() || "Local ward";
  const statusHuman =
    status === "disputed"
      ? "Citizen disputes the authority's resolution."
      : status === "awaiting_verification"
        ? "Authority marked resolved; awaiting citizen verification."
        : status === "reopened"
          ? "Reopened for further work."
          : `${STATUS_LABELS[status]} (past expected deadline).`;

  const defaultCaption = `This civic issue is still unresolved.

Complaint ID: ${complaintId}
Issue: ${CATEGORY_LABELS.en[category]}
Area: ${publicArea}
Status: ${statusHuman}
Last updated: ${formatDate(updatedAt)}

Reported through NagrikBol.

#CivicAccountability #NagrikBol`;

  const [open, setOpen] = useState(false);
  const [caption, setCaption] = useState(defaultCaption);
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isEligible) return null;

  async function handleDownloadImage() {
    if (!confirmed) return;
    const blob = await renderShareCardPng({
      id: complaintId,
      category: CATEGORY_LABELS.en[category],
      area: publicArea,
      statusLabel: STATUS_LABELS[status],
      updatedDate: formatDate(updatedAt),
      description,
    });
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nagrikbol-${complaintId}.png`;
    a.click();
    URL.revokeObjectURL(url);
    setInfoMsg("Shareable image downloaded. You can attach it on X or Instagram.");
  }

  async function handleCopy() {
    if (!confirmed) return;
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setInfoMsg("Could not copy automatically — please copy the text above.");
    }
  }

  function handleShareX() {
    if (!confirmed) return;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleNativeShareInstagram() {
    if (!confirmed) return;
    const blob = await renderShareCardPng({
      id: complaintId,
      category: CATEGORY_LABELS.en[category],
      area: publicArea,
      statusLabel: STATUS_LABELS[status],
      updatedDate: formatDate(updatedAt),
      description,
    });
    if (typeof navigator !== "undefined" && navigator.share && blob) {
      const file = new File([blob], `nagrikbol-${complaintId}.png`, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: caption });
          return;
        } catch {
          // User cancelled or unsupported
        }
      }
    }
    await handleCopy();
    await handleDownloadImage();
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    setInfoMsg(
      "Caption copied and image downloaded. Instagram does not support automatic web posting — paste and upload inside Instagram.",
    );
  }

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Issue still unresolved?
          </h2>
          <p className="mt-0.5 text-xs text-ink-soft">
            You can create a factual public card to share on X or Instagram. Nothing is ever posted
            automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="pill bg-ink px-4 py-2.5 text-xs font-semibold text-cream transition hover:bg-[#16264f]"
        >
          {open ? "Hide Sharing Options" : "Share This Unresolved Issue"}
        </button>
      </div>

      {open && (
        <div className="mt-5 space-y-4 border-t border-hairline pt-4">
          <div className="rounded-xl border border-hairline bg-cream/60 p-3.5 text-xs text-ink-soft">
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <ShieldIcon className="h-4 w-4 text-plum" />
              Privacy &amp; Safety Check
            </p>
            <p className="mt-1">
              Only the complaint ID, category, general area ({publicArea}), and status are
              included. Phone numbers, names, exact home addresses, and private photos are excluded.
            </p>
          </div>

          <div>
            <label htmlFor="share-caption" className="text-xs font-semibold text-ink">
              Edit post text before sharing
            </label>
            <textarea
              id="share-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={7}
              className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/40 p-3 text-xs leading-relaxed text-ink focus:border-plum focus:bg-paper focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-hairline bg-paper p-3 text-xs">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#6b46ff]"
            />
            <span className="text-ink-soft">
              <strong className="text-ink">I confirm I want to share this factual update.</strong> I
              have checked that no private address or personal details are included.
            </span>
          </label>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!confirmed}
              onClick={handleShareX}
              className="pill bg-ink px-4 py-2.5 text-xs font-semibold text-cream transition hover:bg-[#16264f] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Share on X
            </button>
            <button
              type="button"
              disabled={!confirmed}
              onClick={() => void handleNativeShareInstagram()}
              className="pill bg-plum px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-plum-deep disabled:cursor-not-allowed disabled:opacity-45"
            >
              Share on Instagram
            </button>
            <button
              type="button"
              disabled={!confirmed}
              onClick={() => void handleDownloadImage()}
              className="pill border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-plum disabled:cursor-not-allowed disabled:opacity-45"
            >
              Download Shareable Image
            </button>
            <button
              type="button"
              disabled={!confirmed}
              onClick={() => void handleCopy()}
              className="pill inline-flex items-center gap-1.5 border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-plum disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CopyIcon className="h-3.5 w-3.5" />
              {copied ? "Copied!" : "Copy Post Text"}
            </button>
          </div>

          {infoMsg && (
            <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              {infoMsg}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
