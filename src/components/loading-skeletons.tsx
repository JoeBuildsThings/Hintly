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
        <div className="mt-8 overflow-hidden rounded-card border border-line">
          <div className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
            <Skeleton className="size-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-3.5 w-48 max-w-full" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-5 sm:px-6 sm:py-6">
            <Skeleton className="h-7 w-64 max-w-full" />
            <Skeleton className="h-11 w-28 rounded-control" />
          </div>
        </div>
        <div className="mt-10 flex items-center justify-between gap-6">
          <Skeleton className="h-7 w-32" />
          <div className="flex gap-5">
            <Skeleton className="h-5 w-6" />
            <Skeleton className="h-5 w-14" />
          </div>
        </div>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {["w-11/12", "w-2/3", "w-10/12"].map((width) => (
            <li key={width} className="overflow-hidden rounded-card border border-line">
              <div className="flex justify-between px-5 py-3 sm:px-6">
                <Skeleton className="h-5 w-12 rounded-full" />
                <Skeleton className="h-4 w-16" />
              </div>
              <div className="min-h-28 border-t border-line px-5 py-5 sm:px-6 sm:py-6">
                <Skeleton className={`h-5 ${width}`} />
                <Skeleton className="mt-2.5 h-5 w-1/2" />
              </div>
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
