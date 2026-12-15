import { CheckIcon, PinIcon, ShieldIcon } from "@/components/Icons";

/**
 * Purposeful illustrative civic neighbourhood & accountability diagram.
 * Explicitly labelled as an illustration — never claims live GPS telemetry.
 */
export function CivicLifecycleVisual() {
  return (
    <div className="card overflow-hidden bg-paper">
      <div className="flex items-center justify-between border-b border-hairline bg-cream-deep/60 px-4 py-2.5">
        <span className="text-xs font-semibold text-navy">
          How civic accountability works
        </span>
        <span className="rounded-md border border-hairline bg-paper px-2 py-0.5 text-[0.68rem] font-medium text-ink-soft">
          Illustrative workflow
        </span>
      </div>

      {/* Simplified Neighbourhood Street Grid */}
      <div className="relative bg-[#F4F3EE] p-5">
        <svg
          viewBox="0 0 400 185"
          className="h-auto w-full rounded-lg border border-hairline bg-[#FAF9F5]"
          role="img"
          aria-label="Illustrative neighbourhood street map showing civic issue markers"
        >
          {/* Subtle street grid */}
          <path
            d="M0 55 H400 M0 125 H400 M95 0 V185 M255 0 V185"
            stroke="#E3E2DC"
            strokeWidth="12"
          />
          <path
            d="M0 55 H400 M0 125 H400 M95 0 V185 M255 0 V185"
            stroke="#FFFFFF"
            strokeWidth="8"
          />
          {/* City blocks */}
          <rect x="20" y="14" width="54" height="24" rx="4" fill="#EFECE4" />
          <rect x="116" y="72" width="118" height="36" rx="4" fill="#EFECE4" />
          <rect x="276" y="14" width="102" height="24" rx="4" fill="#EFECE4" />
          <rect x="276" y="142" width="96" height="26" rx="4" fill="#EFECE4" />

          {/* Marker 1: Pothole */}
          <g transform="translate(95, 55)">
            <circle r="11" fill="#B83A3A" />
            <circle r="4" fill="#FFFFFF" />
          </g>
          <rect x="112" y="38" width="108" height="24" rx="6" fill="#FFFFFF" stroke="#E3E2DC" />
          <text x="121" y="54" fontSize="10" fontWeight="600" fill="#202B3C">
            Road pothole · Urgent
          </text>

          {/* Marker 2: Streetlight */}
          <g transform="translate(255, 125)">
            <circle r="11" fill="#B7791F" />
            <circle r="4" fill="#FFFFFF" />
          </g>
          <rect x="136" y="138" width="108" height="24" rx="6" fill="#FFFFFF" stroke="#E3E2DC" />
          <text x="145" y="154" fontSize="10" fontWeight="600" fill="#202B3C">
            Streetlight · Assigned
          </text>

          {/* Marker 3: Water leak resolved */}
          <g transform="translate(255, 55)">
            <circle r="11" fill="#287C78" />
            <circle r="4" fill="#FFFFFF" />
          </g>
          <rect x="272" y="43" width="114" height="24" rx="6" fill="#FFFFFF" stroke="#E3E2DC" />
          <text x="281" y="59" fontSize="10" fontWeight="600" fill="#202B3C">
            Water pipe · Verified
          </text>
        </svg>

        {/* Compact Status & Escalation Connection */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-lg border border-hairline bg-paper p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-navy">
              <PinIcon className="h-3.5 w-3.5 text-teal" />
              <span>1. Citizen reports</span>
            </div>
            <p className="mt-1 text-[0.72rem] leading-snug text-ink-soft">
              Voice or text in Marathi, Hindi, or English with location &amp; photo.
            </p>
          </div>

          <div className="rounded-lg border border-hairline bg-paper p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-navy">
              <CheckIcon className="h-3.5 w-3.5 text-teal-muted" />
              <span>2. Team acts &amp; proves</span>
            </div>
            <p className="mt-1 text-[0.72rem] leading-snug text-ink-soft">
              Department team updates progress and uploads completion photos.
            </p>
          </div>

          <div className="rounded-lg border border-hairline bg-paper p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-navy">
              <ShieldIcon className="h-3.5 w-3.5 text-[#B7791F]" />
              <span>3. Verify or escalate</span>
            </div>
            <p className="mt-1 text-[0.72rem] leading-snug text-ink-soft">
              You confirm the fix—or escalate to a higher officer if unresolved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
