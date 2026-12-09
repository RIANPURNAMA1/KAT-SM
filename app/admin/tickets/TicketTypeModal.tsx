"use client";

import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Field, Input, btnClass } from "@/components/ui";
import { saveTicketType } from "./actions";

export function TicketTypeModal({ t }: { t: { id: number; name: string; normalPrice: number; affiliatePrice: number; stock: number } }) {
  return (
    <Modal
      title={`Ubah ${t.name}`}
      trigger={(open) => <button type="button" onClick={open} className={btnClass("secondary", "sm")}>Ubah</button>}
    >
      {(close) => (
        <ActionForm action={saveTicketType} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={t.id} />
          <Field label="Nama"><Input name="name" defaultValue={t.name} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Harga normal (Rp)"><Input name="normalPrice" type="number" min={0} defaultValue={t.normalPrice} required /></Field>
            <Field label="Harga khusus affiliate (Rp)"><Input name="affiliatePrice" type="number" min={0} defaultValue={t.affiliatePrice} required /></Field>
          </div>
          <Field label="Stok total pusat"><Input name="stock" type="number" min={0} defaultValue={t.stock} required /></Field>
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
