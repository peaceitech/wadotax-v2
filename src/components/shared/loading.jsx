import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Announces one message for a group of skeletons.
export function LoadingRegion({ label, children, ...props }) {
  return (
    <div aria-busy="true" {...props}>
      <span role="status" className="sr-only">
        {label}
      </span>
      {children}
    </div>
  );
}

export function IdentitySkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="size-9 rounded-full" />
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-2.5 w-16" />
      </div>
    </div>
  );
}

export function CardSkeleton({ label = "Loading" }) {
  return (
    <LoadingRegion label={label}>
      <Card>
        <CardHeader>
          <IdentitySkeleton />
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-5">
          {["w-24", "w-20", "w-28", "w-16"].map((width) => (
            <div key={width} className="space-y-2">
              <Skeleton className="h-2.5 w-14" />
              <Skeleton className={`h-3.5 max-w-full ${width}`} />
            </div>
          ))}
        </CardContent>
      </Card>
    </LoadingRegion>
  );
}

export function FormSkeleton({ label = "Loading form", fields = 3 }) {
  return (
    <LoadingRegion label={label}>
      <Card>
        <CardContent className="space-y-5">
          {Array.from({ length: fields }, (_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-full rounded-lg pointer-coarse:h-11" />
            </div>
          ))}
        </CardContent>
        <CardFooter className="justify-end">
          <Skeleton className="h-10 w-28 rounded-lg pointer-coarse:h-11" />
        </CardFooter>
      </Card>
    </LoadingRegion>
  );
}
