import { cn } from '@/lib/utils'

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-white/[0.06]', className)}
      {...props}
    />
  )
}

export function DashboardSkeleton() {
  return (
    <div>
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-7">
        <Skeleton className="h-8 w-48" />
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-20 rounded-full" />
        </div>
      </div>

      {/* Grid skeleton */}
      <div className="grid grid-cols-12 gap-[18px]">
        {/* Metric cards */}
        <div className="col-span-12 md:col-span-6 lg:col-span-3">
          <Skeleton className="h-[200px] rounded-3xl" />
        </div>
        <div className="col-span-12 md:col-span-6 lg:col-span-3">
          <Skeleton className="h-[200px] rounded-3xl" />
        </div>

        {/* Top municipalities */}
        <div className="col-span-12 lg:col-span-6 lg:row-span-2">
          <Skeleton className="h-[440px] rounded-3xl" />
        </div>

        {/* Progress chart */}
        <div className="col-span-12 lg:col-span-6">
          <Skeleton className="h-[240px] rounded-3xl" />
        </div>

        {/* Overview + Activity */}
        <div className="col-span-12 lg:col-span-6">
          <Skeleton className="h-[340px] rounded-3xl" />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <Skeleton className="h-[340px] rounded-3xl" />
        </div>
      </div>
    </div>
  )
}

export function MunicipalityListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-16 rounded-2xl" />
      ))}
    </div>
  )
}

export function AnalysisResultSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-24 rounded-2xl" />
      <div className="grid grid-cols-3 gap-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  )
}

export { Skeleton }
