import { PageTitle, Skeleton } from "./ui";

/**
 * Loading states mirror the real layout's spacing, so nothing jumps when the
 * content arrives. Shapes only: no fake text. Announced once to screen
 * readers through a polite status. Each group of shapes pulses as one layer
 * (.skeleton-group), never shape by shape.
 */

function LoadingStatus({ label }: { label: string }) {
  return (
    <p role="status" className="sr-only">
      {label}
    </p>
  );
}

export function InboxSkeleton() {
  return (
    <>
      <LoadingStatus label="Loading your inbox" />
      <PageTitle>Inbox</PageTitle>
      <div aria-hidden="true" className="skeleton-group">
        <div className="mt-3 flex h-11 items-center">
          <Skeleton className="h-6 w-64 max-w-full" />
        </div>
        <ul className="mt-8 grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((note) => (
            <li key={note}>
              <Skeleton className="h-52 w-full" />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export function SettingsSkeleton() {
  return (
    <>
      <LoadingStatus label="Loading settings" />
      <PageTitle>Settings</PageTitle>
      <div aria-hidden="true" className="skeleton-group mt-8">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="grid gap-4 border-t border-line py-8 sm:grid-cols-[12rem_1fr]">
            <Skeleton className="h-6 w-36" />
            <div className="space-y-3">
              <Skeleton className="h-5 w-full max-w-md" />
              <Skeleton className="h-5 w-2/3 max-w-sm" />
              <Skeleton className="h-11 w-40 rounded-control" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
