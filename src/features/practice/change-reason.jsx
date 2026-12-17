import { Field } from "@/components/shared/field";
import { Input } from "@/components/ui/input";

export function Reason({ register, error }) {
  return (
    <Field
      label="Reason for change"
      hint="Use a fictional reason. Leave out personal and contact details."
      error={error}
    >
      {(control) => (
        <Input {...control} {...register("reason")} maxLength={120} required />
      )}
    </Field>
  );
}
export const confirmDiscard = () =>
  window.confirm("Discard your unsaved changes?");
