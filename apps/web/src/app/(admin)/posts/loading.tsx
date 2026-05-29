import { Skeleton } from "@/components/ui/skeleton";

export default function PostsLoading() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-9 w-32" />
          <Skeleton className="mt-2 h-5 w-64" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <Skeleton className="h-9 w-[150px]" />
        <Skeleton className="h-9 w-[130px]" />
        <Skeleton className="h-9 w-[200px]" />
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="h-10 px-4 text-left"><Skeleton className="h-4 w-12" /></th>
              <th className="h-10 px-4 text-left"><Skeleton className="h-4 w-12" /></th>
              <th className="h-10 px-4 text-left"><Skeleton className="h-4 w-10" /></th>
              <th className="h-10 px-4 text-left"><Skeleton className="h-4 w-14" /></th>
              <th className="h-10 px-4 text-left"><Skeleton className="h-4 w-16" /></th>
              <th className="h-10 px-4 text-left w-10"></th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-b">
                <td className="px-4 py-3"><Skeleton className="h-4 w-48" /></td>
                <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-full" /></td>
                <td className="px-4 py-3"><Skeleton className="h-4 w-12" /></td>
                <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                <td className="px-4 py-3"><Skeleton className="h-4 w-6" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
