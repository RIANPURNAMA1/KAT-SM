"use client";

import type { ReactNode } from "react";
import type { ActionState } from "@/lib/action";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { btnClass } from "@/components/ui";

type ServerAction = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/**
 * Tombol + modal berisi form server action. Field form dikirim sebagai children (JSX dari server component).
 * Modal tertutup otomatis setelah sukses.
 */
export function ModalForm({ label, title, action, children, submitLabel = "Simpan", variant = "primary", size = "md", wide, confirm, icon }: {
  label: ReactNode; title: string; action: ServerAction; children: ReactNode; submitLabel?: string;
  variant?: "primary" | "secondary" | "danger" | "success" | "ghost"; size?: "sm" | "md"; wide?: boolean; confirm?: string; icon?: ReactNode;
}) {
  return (
    <Modal
      title={title}
      wide={wide}
      trigger={(open) => (
        <button type="button" onClick={open} className={btnClass(variant, size)}>
          {icon}
          {label}
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={action} onSuccess={close} className="space-y-4" confirm={confirm}>
          {children}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btnClass("secondary")}>Batal</button>
            <SubmitButton variant={variant === "ghost" || variant === "secondary" ? "primary" : variant}>{submitLabel}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
