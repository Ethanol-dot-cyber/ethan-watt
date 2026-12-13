import { useRef, useState, type DragEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export interface ExtractedField<T> {
  value: T | null;
  confidence: number;
}

export interface ExtractedFields {
  provider: ExtractedField<string>;
  planName: ExtractedField<string>;
  annualDeductible: ExtractedField<number>;
  deductibleMet: ExtractedField<number>;
  copay: ExtractedField<number>;
  coinsurancePct: ExtractedField<number>;
  oopMax: ExtractedField<number>;
  oopMet: ExtractedField<number>;
}

const ACCEPTED = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 6 * 1024 * 1024;

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("We couldn't open that file."));
    reader.readAsDataURL(file);
  });

async function extract(file: File): Promise<ExtractedFields> {
  if (!ACCEPTED.includes(file.type)) throw new Error("Please upload a PDF, PNG, JPG or WebP file.");
  if (file.size > MAX_BYTES) throw new Error("That file is larger than 6 MB. Please upload a smaller one.");

  const fileBase64 = await toBase64(file);
  const { data, error } = await supabase.functions.invoke("extract-insurance", {
    body: { fileBase64, mimeType: file.type, filename: file.name },
  });
  if (error) {
    let message = "We couldn't read that document. You can enter your details by hand.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (typeof body?.error === "string") message = body.error;
    } catch {
      // keep the default message
    }
    throw new Error(message);
  }
  return data.fields as ExtractedFields;
}

export function DocumentUpload({ onExtracted }: { onExtracted: (fields: ExtractedFields) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const mutation = useMutation({ mutationFn: extract, onSuccess: onExtracted });

  const handleFile = (file: File | undefined) => {
    if (!file || mutation.isPending) return;
    setFileName(file.name);
    mutation.mutate(file);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        disabled={mutation.isPending}
        className={cn(
          "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-input bg-muted/40 px-6 py-7 text-center transition-colors duration-200",
          "hover:border-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          dragging && "border-primary bg-secondary",
          mutation.isPending && "cursor-wait",
        )}
      >
        {mutation.isPending ? (
          <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
        ) : mutation.isSuccess ? (
          <CheckCircle2 className="h-7 w-7 text-teal" aria-hidden="true" />
        ) : (
          <FileUp className="h-7 w-7 text-primary" aria-hidden="true" />
        )}
        <span className="font-semibold text-foreground">
          {mutation.isPending
            ? `Reading ${fileName}…`
            : mutation.isSuccess
              ? `Read ${fileName}. Upload a different document`
              : "Upload insurance document"}
        </span>
        <span className="text-sm text-muted-foreground">
          Drag and drop or click to choose. PDF or image, up to 6 MB. We'll fill in what we can find.
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Insurance document"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm">
        {mutation.isError && <span className="text-destructive">{mutation.error.message}</span>}
        {mutation.isSuccess && (
          <span className="text-teal-strong">Done. Check the fields below and fix anything that looks off.</span>
        )}
      </p>
    </div>
  );
}
