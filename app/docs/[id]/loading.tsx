/** Route-level loading state while the document is fetched on the server. */
export default function LoadingDocument() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 py-3">
          <div className="h-5 w-36 animate-pulse rounded bg-canvas" />
          <div className="h-7 flex-1 animate-pulse rounded bg-canvas" />
          <div className="h-5 w-14 animate-pulse rounded bg-canvas" />
        </div>
        <div className="mx-auto w-full max-w-3xl px-4 pb-3">
          <div className="h-9 w-full animate-pulse rounded-lg bg-canvas" />
        </div>
      </div>

      <main className="flex-1 px-4 py-8">
        <div className="mx-auto w-full max-w-3xl rounded-sm border border-line bg-white px-12 py-14 shadow-sm">
          <div className="h-7 w-2/5 animate-pulse rounded bg-canvas" />
          <div className="mt-6 h-4 w-full animate-pulse rounded bg-canvas" />
          <div className="mt-3 h-4 w-11/12 animate-pulse rounded bg-canvas" />
          <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-canvas" />
        </div>
      </main>
    </div>
  );
}
