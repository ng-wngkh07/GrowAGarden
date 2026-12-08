"use client";

import { useId } from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 40, className }: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `cg-bg-${uid}`;
  const goldId = `cg-gold-${uid}`;
  const cloudId = `cg-cloud-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="64" y1="32" x2="448" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#288B59" />
          <stop offset="52%" stopColor="#196A42" />
          <stop offset="100%" stopColor="#0F462B" />
        </linearGradient>
        <radialGradient
          id={goldId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(298 158) rotate(130) scale(52)"
        >
          <stop offset="0%" stopColor="#FFF7C4" />
          <stop offset="42%" stopColor="#F7BC34" />
          <stop offset="100%" stopColor="#C67B07" />
        </radialGradient>
        <linearGradient id={cloudId} x1="256" y1="274" x2="256" y2="432" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="76%" stopColor="#F2F9F5" />
          <stop offset="100%" stopColor="#D2EAE0" />
        </linearGradient>
      </defs>

      <rect x="20" y="20" width="472" height="472" rx="116" fill={`url(#${bgId})`} />
      <rect
        x="28"
        y="28"
        width="456"
        height="456"
        rx="108"
        stroke="#FFFFFF"
        strokeOpacity="0.16"
        strokeWidth="4"
      />

      <path d="M256 212 C218 162 222 100 256 70 C290 100 294 162 256 212 Z" fill="#9AF0B6" />
      <path d="M252 256 C188 248 134 202 128 144 C186 138 242 184 252 256 Z" fill="#6EDB97" />
      <path d="M260 252 C324 244 378 198 384 140 C326 134 270 180 260 252 Z" fill="#49BF79" />

      <path d="M256 322 L256 198" stroke="#FAF3E5" strokeWidth="20" strokeLinecap="round" />
      <path
        d="M256 266 C236 248 220 232 204 220"
        stroke="#FAF3E5"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M256 258 C276 240 292 224 308 214"
        stroke="#FAF3E5"
        strokeWidth="12"
        strokeLinecap="round"
      />

      <circle cx="308" cy="170" r="30" fill={`url(#${goldId})`} stroke="#FFF4BE" strokeWidth="3.5" />
      <ellipse
        cx="298"
        cy="158"
        rx="9"
        ry="5.5"
        transform="rotate(-32 298 158)"
        fill="#FFFFFF"
        fillOpacity="0.75"
      />

      <g transform="translate(0, 26)">
        <path
          d="M138 398 H374 C407 398 432 374 432 343 C432 315 411 292 383 289 C374 256 344 234 309 234 C290 234 273 241 259 252 C245 234 222 224 196 226 C158 229 128 259 124 297 C98 304 80 326 80 353 C80 379 105 398 138 398 Z"
          fill={`url(#${cloudId})`}
        />
      </g>

      <path
        d="M148 112 L153 124 L165 129 L153 134 L148 146 L143 134 L131 129 L143 124 Z"
        fill="#FFE68A"
      />
    </svg>
  );
}
