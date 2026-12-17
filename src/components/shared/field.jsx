import { useId } from "react";
import { cn } from "cn";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/*
 * Label, hint and error for one control. `children` receives the attributes
 * that connect the control to them:
 *   <Field label="Name" error={error}>{(control) => <Input {...control} />}</Field>
 */
export function Field({ label, hint, error, className, children }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-invalid": Boolean(error) || undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

// options: [{ value, label }]. See toOptions() in lib/labels.js.
export function SelectField({
  value,
  onChange,
  options,
  placeholder,
  disabled,
  ...field
}) {
  return (
    <Field {...field}>
      {(control) => (
        <Select
          items={options}
          value={value || null}
          onValueChange={onChange}
          disabled={disabled}
        >
          <SelectTrigger className="w-full" {...control}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}
