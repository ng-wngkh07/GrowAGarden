"use client";

import type { PlantSpecies } from "@/lib/plants";

interface PlantArtworkProps {
  species: PlantSpecies;
  level: number;
  size?: number;
  animate?: boolean;
  goldenAura?: boolean;
}

export function PlantArtwork({
  species,
  level,
  size = 220,
  animate = false,
  goldenAura = false,
}: PlantArtworkProps) {
  const { primary, secondary, accent, trunk } = species.palette;
  const clampedLevel = Math.max(1, Math.min(5, level));
  const isLegendary = species.rarity === "legendary";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 220 220"
      role="img"
      aria-label={`${species.name} — Cấp ${clampedLevel}`}
      className="select-none"
    >
      <defs>
        <radialGradient id={`halo-${species.id}`} cx="50%" cy="48%" r="48%">
          <stop
            offset="0%"
            stopColor={goldenAura || isLegendary ? "#F5B731" : secondary}
            stopOpacity={goldenAura || isLegendary ? "0.28" : "0.14"}
          />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft botanical halo */}
      <circle cx="110" cy="112" r="92" fill={`url(#halo-${species.id})`} />

      {/* Soil mound / terracotta base */}
      <ellipse cx="110" cy="188" rx="64" ry="14" fill="#D8E4DA" />
      <path
        d="M66 186 Q110 172 154 186 Q146 196 110 196 Q74 196 66 186 Z"
        fill="#6D5340"
      />
      <ellipse cx="110" cy="185" rx="34" ry="5.5" fill="#8A6C54" opacity="0.65" />

      <g className={animate ? "botanical-sway" : undefined}>
        {/* LEVEL 1: Seed / Sprout */}
        {clampedLevel === 1 && (
          <g>
            <path
              d="M110 183 L110 154"
              stroke={species.kind === "flower" ? trunk : primary}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M110 162 Q92 146 84 156 Q90 170 110 164 Z"
              fill={secondary}
            />
            <path
              d="M110 158 Q128 142 136 152 Q130 166 110 160 Z"
              fill={primary}
            />
            <ellipse cx="110" cy="182" rx="7" ry="4.5" fill="#A47E58" />
          </g>
        )}

        {/* LEVEL 2: Young Shoot */}
        {clampedLevel === 2 && (
          <g>
            <path
              d="M110 184 Q108 152 111 124"
              stroke={trunk}
              strokeWidth="5.5"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M109 162 Q84 148 78 158 Q88 172 109 164 Z" fill={primary} />
            <path d="M111 148 Q138 134 143 145 Q132 158 111 150 Z" fill={secondary} />
            <ellipse cx="111" cy="118" rx="16" ry="13" fill={primary} />
            <ellipse cx="116" cy="114" rx="10" ry="8" fill={accent} opacity="0.55" />
          </g>
        )}

        {/* LEVEL 3: Sapling / Flower Bud */}
        {clampedLevel === 3 && species.kind === "tree" && (
          <g>
            <path
              d="M110 185 L110 112"
              stroke={trunk}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M110 144 L86 126"
              stroke={trunk}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M110 138 L134 120"
              stroke={trunk}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="84" cy="118" r="22" fill={primary} />
            <circle cx="136" cy="114" r="22" fill={secondary} />
            <circle cx="110" cy="96" r="28" fill={primary} />
            <circle cx="114" cy="90" r="16" fill={accent} opacity="0.45" />
          </g>
        )}

        {clampedLevel === 3 && species.kind === "flower" && (
          <g>
            <path
              d="M110 185 Q106 144 110 100"
              stroke={trunk}
              strokeWidth="5.5"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M108 156 Q78 142 74 156 Q86 172 108 160 Z" fill={trunk} />
            <path d="M110 140 Q142 126 146 140 Q132 156 110 144 Z" fill="#3B8C5E" />
            {/* Closed bud */}
            <path
              d="M110 74 Q94 94 102 108 L118 108 Q126 94 110 74 Z"
              fill={primary}
            />
            <path
              d="M102 106 Q110 94 118 106"
              fill={secondary}
            />
          </g>
        )}

        {/* LEVEL 4 & 5: TREES */}
        {clampedLevel >= 4 && species.kind === "tree" && (
          <g>
            {/* Trunk & roots */}
            <path
              d="M100 185 Q104 150 104 106 L116 106 Q116 150 120 185 Z"
              fill={trunk}
            />
            <path
              d="M106 132 L76 106"
              stroke={trunk}
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M114 126 L144 102"
              stroke={trunk}
              strokeWidth="6"
              strokeLinecap="round"
            />

            {species.id === "thong-xanh" ? (
              <g>
                {/* Layered pine tiers */}
                <polygon points="110,42 72,96 148,96" fill={secondary} />
                <polygon points="110,66 64,122 156,122" fill={primary} />
                {clampedLevel === 5 && (
                  <polygon points="110,92 54,150 166,150" fill={primary} />
                )}
                <polygon points="110,42 94,76 126,76" fill={accent} opacity="0.45" />
              </g>
            ) : (
              <g>
                {/* Lush rounded / multi-crown canopy */}
                <circle cx="76" cy="106" r={clampedLevel === 5 ? 30 : 25} fill={primary} />
                <circle cx="144" cy="104" r={clampedLevel === 5 ? 30 : 25} fill={secondary} />
                <circle cx="110" cy="76" r={clampedLevel === 5 ? 36 : 30} fill={primary} />
                <circle cx="96" cy="88" r="24" fill={secondary} opacity="0.88" />
                <circle cx="126" cy="84" r="22" fill={accent} opacity="0.55" />
                {clampedLevel === 5 && (
                  <>
                    <circle cx="60" cy="116" r="18" fill={secondary} opacity="0.9" />
                    <circle cx="160" cy="114" r="18" fill={primary} opacity="0.9" />
                  </>
                )}
              </g>
            )}

            {/* Golden fruits or blossoms on Level 5 */}
            {clampedLevel === 5 && (
              <g>
                <circle cx="82" cy="100" r="5" fill={goldenAura || isLegendary ? "#F5B731" : accent} />
                <circle cx="128" cy="86" r="5.5" fill={goldenAura || isLegendary ? "#F5B731" : accent} />
                <circle cx="106" cy="64" r="4.5" fill={goldenAura || isLegendary ? "#F5B731" : accent} />
                <circle cx="144" cy="110" r="5" fill={goldenAura || isLegendary ? "#F5B731" : accent} />
              </g>
            )}
          </g>
        )}

        {/* LEVEL 4 & 5: FLOWERS */}
        {clampedLevel >= 4 && species.kind === "flower" && (
          <g>
            <path
              d="M110 185 Q104 140 110 92"
              stroke={trunk}
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
            {clampedLevel === 5 && (
              <>
                <path
                  d="M108 158 Q84 128 74 108"
                  stroke={trunk}
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M110 150 Q138 126 146 110"
                  stroke={trunk}
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            )}

            {/* Leaves */}
            <path d="M108 164 Q72 150 68 166 Q84 182 108 168 Z" fill={trunk} />
            <path d="M111 152 Q148 138 152 154 Q136 170 111 156 Z" fill="#3B8C5E" />

            {/* Main bloom */}
            <g transform="translate(110, 84)">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <ellipse
                  key={deg}
                  cx="0"
                  cy={clampedLevel === 5 ? -26 : -21}
                  rx={clampedLevel === 5 ? 11 : 9}
                  ry={clampedLevel === 5 ? 20 : 16}
                  fill={deg % 90 === 0 ? primary : secondary}
                  transform={`rotate(${deg})`}
                />
              ))}
              <circle cx="0" cy="0" r={clampedLevel === 5 ? 15 : 12} fill={accent} />
              <circle cx="-3" cy="-3" r="4" fill="#FFFFFF" opacity="0.35" />
            </g>

            {/* Side mini blooms on Level 5 */}
            {clampedLevel === 5 && (
              <>
                <g transform="translate(74, 106) scale(0.55)">
                  {[0, 60, 120, 180, 240, 300].map((deg) => (
                    <ellipse
                      key={deg}
                      cx="0"
                      cy="-22"
                      rx="10"
                      ry="18"
                      fill={secondary}
                      transform={`rotate(${deg})`}
                    />
                  ))}
                  <circle cx="0" cy="0" r="12" fill={accent} />
                </g>
                <g transform="translate(146, 108) scale(0.55)">
                  {[0, 60, 120, 180, 240, 300].map((deg) => (
                    <ellipse
                      key={deg}
                      cx="0"
                      cy="-22"
                      rx="10"
                      ry="18"
                      fill={primary}
                      transform={`rotate(${deg})`}
                    />
                  ))}
                  <circle cx="0" cy="0" r="12" fill={accent} />
                </g>
              </>
            )}
          </g>
        )}
      </g>

      {/* Golden sparkle dots for Level 5 / golden aura */}
      {(clampedLevel === 5 || goldenAura) && (
        <g fill="#F5B731">
          <circle cx="48" cy="64" r="3" opacity="0.85" />
          <circle cx="172" cy="58" r="3.5" opacity="0.85" />
          <circle cx="164" cy="148" r="2.5" opacity="0.7" />
          <circle cx="56" cy="144" r="2.5" opacity="0.7" />
        </g>
      )}
    </svg>
  );
}
