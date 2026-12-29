"use client";

import { useRef, type ReactNode } from "react";
import { useUploadUserIcon } from "@/services/fastapi/user";

/** The hidden file input behind every "change photo" control, and its upload. */
export default function AvatarPicker({
  children,
}: {
  children: (picker: { open: () => void; isPending: boolean }) => ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadUserIcon();

  return (
    <>
      {children({
        open: () => inputRef.current?.click(),
        isPending: upload.isPending,
      })}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) upload.mutate(file);
          // Lets the same file be picked again after a failure
          event.target.value = "";
        }}
      />
    </>
  );
}
