import React from "react";

interface BrandMarkProps {
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="22"
          height="22"
          rx="3"
          className="stroke-subtle"
          strokeWidth="1.25"
        />
        <path
          d="M4.75 17.75L9.75 6.25H11.5L13.75 11.25"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M6.75 13.75H12.25"
          stroke="var(--accent-brand)"
          strokeWidth="1.75"
          strokeLinecap="square"
        />
        <path
          d="M16.5 8.25V17.75M14.75 9.75L16.5 8.25"
          stroke="var(--accent-brand)"
          strokeWidth="1.75"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <rect x="18.25" y="4.75" width="2" height="2" fill="var(--accent-brand)" />
      </svg>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-[-0.03em] text-primary">
          A1Ops
        </span>
      )}
    </div>
  );
};
