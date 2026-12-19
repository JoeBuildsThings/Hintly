import type { z } from "zod";

/** State returned by form Server Actions and rendered by form components. */
export type FormState = {
  status: "idle" | "error" | "success";
  /** Message for the whole form, announced to assistive technology. */
  message?: string;
  /** Per-field validation messages. */
  fieldErrors?: Partial<Record<string, string>>;
  /** Echoed non-sensitive values so the form can be refilled after an error. */
  values?: Partial<Record<string, string>>;
};

export const initialFormState: FormState = { status: "idle" };

/** Reads a text field from FormData; files and missing fields become "". */
export function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** First validation message per field. */
export function fieldErrorsFrom(error: z.ZodError): Partial<Record<string, string>> {
  const errors: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "form";
    errors[key] ??= issue.message;
  }
  return errors;
}
