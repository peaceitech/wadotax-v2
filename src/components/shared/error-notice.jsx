import { CircleAlert } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { errorMessages } from "@/lib/labels";

// Explains a failed service call. `onRetry` adds a button.
export function ErrorNotice({ error, onRetry, className }) {
  return (
    <Alert variant="destructive" className={className}>
      <CircleAlert aria-hidden="true" />
      <AlertTitle>
        {errorMessages[error.code] ?? errorMessages.server_error}
      </AlertTitle>
      {onRetry && (
        <div className="col-start-2 mt-2">
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </Alert>
  );
}
