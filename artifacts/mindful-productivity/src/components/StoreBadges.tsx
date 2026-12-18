import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/publicLinks";

const badgeClass =
  "inline-flex h-[52px] items-center gap-2.5 rounded-[10px] bg-black px-3.5 text-white ring-1 ring-inset ring-white/25 transition-colors hover:bg-[#1A1A1A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]";

function AppleMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      <path d="M16.365 1.43c0 1.14-.46 2.22-1.2 3.02-.78.86-2.06 1.52-3.14 1.43-.14-1.1.42-2.26 1.14-3.05.78-.88 2.14-1.52 3.2-1.4zM20.5 17.2c-.56 1.28-.83 1.85-1.55 2.98-1 1.56-2.4 3.5-4.15 3.52-1.56.02-1.96-1.02-4.08-1-2.12.02-2.56 1.03-4.12 1.01-1.74-.02-3.07-1.78-4.07-3.34C.7 17.64-.4 13.2 1.3 10.2c1.1-1.95 2.84-3.1 4.5-3.1 1.7 0 2.77 1.05 4.18 1.05 1.37 0 2.2-1.06 4.18-1.06 1.5 0 3.08.82 4.18 2.24-3.67 2.01-3.08 7.24.16 7.87z" />
    </svg>
  );
}

function PlayMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="m12.95 12.36-8.48 8.48a2.2 2.2 0 0 1-.66-1.6V4.76c0-.62.25-1.18.66-1.59z"
      />
      <path
        fill="#34A853"
        d="M16.4 8.9 13.7 11.6l-.75.76L4.47 3.17A2.2 2.2 0 0 1 6.2 2.5l10.2 6.4z"
      />
      <path
        fill="#FBBC04"
        d="M16.4 15.1 6.2 21.5c-.7.44-1.56.4-2.2-.2l8.7-8.7.75-.76z"
      />
      <path
        fill="#EA4335"
        d="m20.14 10.6-3.74-2.3-2.7 2.7 2.7 2.7 3.74-2.16c.7-.4.7-1.54 0-1.94z"
      />
    </svg>
  );
}

function BadgeLabel({ kicker, name }: { kicker: string; name: string }) {
  return (
    <span className="text-start leading-none" aria-hidden="true">
      <span className="block font-sans text-[10px] font-medium tracking-wide text-white/75">
        {kicker}
      </span>
      <span className="mt-1 block font-sans text-[15px] font-semibold tracking-tight">
        {name}
      </span>
    </span>
  );
}

export function StoreBadges({
  idPrefix,
  className,
  appStoreLabel,
  appStoreKicker,
  appStoreName,
  playLabel,
  playKicker,
  playName,
}: {
  idPrefix: string;
  className?: string;
  appStoreLabel: string;
  appStoreKicker: string;
  appStoreName: string;
  playLabel: string;
  playKicker: string;
  playName: string;
}) {
  return (
    <div className={`flex flex-wrap gap-3 ${className ?? ""}`}>
      <a
        href={APP_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        dir="ltr"
        className={badgeClass}
        aria-label={appStoreLabel}
        data-testid={`${idPrefix}-app-store`}
      >
        <AppleMark />
        <BadgeLabel kicker={appStoreKicker} name={appStoreName} />
      </a>
      <a
        href={PLAY_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        dir="ltr"
        className={badgeClass}
        aria-label={playLabel}
        data-testid={`${idPrefix}-google-play`}
      >
        <PlayMark />
        <BadgeLabel kicker={playKicker} name={playName} />
      </a>
    </div>
  );
}
