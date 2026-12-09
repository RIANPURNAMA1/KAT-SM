"use client";

import { Pencil, Plus } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Select } from "@/components/ui";
import { saveCampaign } from "./actions";
import { CAMPAIGN_STATUS_LABEL, PLATFORM_LABEL } from "./metrics";

export interface CampaignValues {
  id?: number; name: string; affiliateId?: number; productId?: number; platform: string; status: string;
  startDate: string; endDate: string; budget: number;
}

export function CampaignModal({ affiliates, products, initial }: {
  affiliates: { id: number; name: string; code: string | null }[];
  products: { id: number; code: string; name: string }[];
  initial?: CampaignValues;
}) {
  const v: CampaignValues = initial ?? { name: "", platform: "META", status: "DRAFT", startDate: "", endDate: "", budget: 0 };
  return (
    <Modal
      wide
      title={initial ? "Ubah campaign" : "Campaign baru"}
      trigger={(open) =>
        initial ? (
          <Button variant="secondary" onClick={open}><Pencil className="h-4 w-4" /> Ubah</Button>
        ) : (
          <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Campaign</Button>
        )
      }
    >
      {(close) => (
        <ActionForm action={saveCampaign} onSuccess={close} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {v.id && <input type="hidden" name="id" value={v.id} />}
          <Field label="Nama campaign" required className="sm:col-span-2"><Input name="name" defaultValue={v.name} required /></Field>
          <Field label="Affiliate" required>
            <Select name="affiliateId" defaultValue={v.affiliateId ?? ""} required>
              <option value="">Pilih affiliate</option>
              {affiliates.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
            </Select>
          </Field>
          <Field label="Produk (sumber saldo)" required>
            <Select name="productId" defaultValue={v.productId ?? ""} required>
              <option value="">Pilih produk</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </Select>
          </Field>
          <Field label="Platform" required>
            <Select name="platform" defaultValue={v.platform}>
              {Object.entries(PLATFORM_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select name="status" defaultValue={v.status}>
              {Object.entries(CAMPAIGN_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Tanggal mulai" required><Input type="date" name="startDate" defaultValue={v.startDate} required /></Field>
          <Field label="Tanggal selesai"><Input type="date" name="endDate" defaultValue={v.endDate} /></Field>
          <Field label="Anggaran (Rp)" hint="Rencana anggaran. Dana nyata dialokasikan dari saldo iklan di halaman detail." className="sm:col-span-2">
            <Input type="number" min={0} name="budget" defaultValue={v.budget} />
          </Field>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={close}>Batal</Button>
            <SubmitButton>Simpan</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
