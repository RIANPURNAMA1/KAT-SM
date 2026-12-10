"use client";

import { useState } from "react";
import { Dices, Eye, EyeOff, KeyRound, Pencil, Plus } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { createAffiliate, updateAffiliate, changeAffiliateStatus, rejectAffiliate, approveAffiliate, setAffiliatePassword } from "@/app/admin/affiliates/actions";

export type Profile = {
  id: number; name: string; whatsapp: string; email: string; gender: string | null; birthDate: string | null;
  address: string | null; addressKorea: string | null; emergencyRelation: string | null; emergencyPhone: string | null;
  enagicId: string | null; sponsor: string | null; notes: string | null;
};

function ProfileFields({ a }: { a?: Profile }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Nama" required className="sm:col-span-2"><Input name="name" defaultValue={a?.name} required /></Field>
      <Field label="Email aktif" required><Input name="email" type="email" defaultValue={a?.email} required /></Field>
      <Field label="No. WA" required><Input name="whatsapp" defaultValue={a?.whatsapp} placeholder="08xxxxxxxxxx" required /></Field>
      <Field label="Jenis kelamin">
        <Select name="gender" defaultValue={a?.gender ?? ""}>
          <option value="">Pilih jenis kelamin</option>
          <option value="L">Laki-laki</option>
          <option value="P">Perempuan</option>
        </Select>
      </Field>
      <Field label="Tanggal lahir"><Input name="birthDate" type="date" defaultValue={a?.birthDate ?? ""} /></Field>
      <Field label="Alamat di Indonesia" className="sm:col-span-2"><Textarea name="address" defaultValue={a?.address ?? ""} className="min-h-[70px]" /></Field>
      <Field label="Alamat di Korea" hint="Isi bila berdomisili di Korea." className="sm:col-span-2"><Textarea name="addressKorea" defaultValue={a?.addressKorea ?? ""} className="min-h-[70px]" /></Field>
      <Field label="Hubungan kontak emergency">
        <Select name="emergencyRelation" defaultValue={a?.emergencyRelation ?? ""}>
          <option value="">Pilih hubungan</option>
          <option value="Suami">Suami</option>
          <option value="Istri">Istri</option>
          <option value="Kerabat">Kerabat</option>
        </Select>
      </Field>
      <Field label="Nomor kontak emergency"><Input name="emergencyPhone" defaultValue={a?.emergencyPhone ?? ""} placeholder="08xxxxxxxxxx" /></Field>
      <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:col-span-2">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tidak wajib diisi</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="No. ID Enagic"><Input name="enagicId" defaultValue={a?.enagicId ?? ""} /></Field>
          <Field label="Sponsor langsung"><Input name="sponsor" defaultValue={a?.sponsor ?? ""} /></Field>
        </div>
      </div>
      <Field label="Catatan admin" className="sm:col-span-2"><Textarea name="notes" defaultValue={a?.notes ?? ""} /></Field>
    </div>
  );
}

export function CreateAffiliateButton() {
  return (
    <Modal
      title="Tambah affiliate"
      wide
      trigger={(open) => <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Affiliate</Button>}
    >
      {(close) => (
        <ActionForm action={createAffiliate} onSuccess={close} className="space-y-4">
          <ProfileFields />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="approve" defaultChecked className="h-4 w-4 rounded border-slate-300" />
            Langsung setujui &amp; buat kode affiliate
          </label>
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function EditAffiliateButton({ a, size = "md" }: { a: Profile; size?: "sm" | "md" }) {
  return (
    <Modal title="Ubah profil affiliate" wide trigger={(open) => <Button variant="secondary" size={size} onClick={open}><Pencil className="h-4 w-4" /> Ubah Profil</Button>}>
      {(close) => (
        <ActionForm action={updateAffiliate} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={a.id} />
          <ProfileFields a={a} />
          <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function ReviewButtons({ id, canApprove, canReject, allowReject, size = "md" }: { id: number; canApprove: boolean; canReject: boolean; allowReject: boolean; size?: "sm" | "md" }) {
  return (
    <div className="flex flex-wrap gap-2">
      {canApprove && (
        <Modal title="Setujui pendaftaran" trigger={(open) => <Button variant="success" size={size} onClick={open}>Setujui</Button>}>
          {(close) => (
            <ActionForm action={approveAffiliate} onSuccess={close} className="space-y-4">
              <input type="hidden" name="id" value={id} />
              <p className="text-sm text-slate-600">Sistem akan membuat kode affiliate otomatis dan wallet saldo iklan.</p>
              <Field label="Catatan (opsional)"><Textarea name="reason" /></Field>
              <div className="flex justify-end"><SubmitButton variant="success">Setujui</SubmitButton></div>
            </ActionForm>
          )}
        </Modal>
      )}
      {canReject && allowReject && (
        <Modal title="Tolak pendaftaran" trigger={(open) => <Button variant="danger" size={size} onClick={open}>Tolak</Button>}>
          {(close) => (
            <ActionForm action={rejectAffiliate} onSuccess={close} className="space-y-4">
              <input type="hidden" name="id" value={id} />
              <Field label="Alasan penolakan" required><Textarea name="reason" required /></Field>
              <div className="flex justify-end"><SubmitButton variant="danger">Tolak pendaftaran</SubmitButton></div>
            </ActionForm>
          )}
        </Modal>
      )}
    </div>
  );
}

export function StatusChangeButton({ id, current }: { id: number; current: string }) {
  const options = [["APPROVED", "Aktifkan (Disetujui)"], ["SUSPENDED", "Tangguhkan"], ["INACTIVE", "Nonaktifkan"]].filter(([v]) => v !== current);
  return (
    <Modal title="Ubah status affiliate" trigger={(open) => <Button variant="secondary" onClick={open}>Ubah Status</Button>}>
      {(close) => (
        <ActionForm action={changeAffiliateStatus} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <Field label="Status baru" required>
            <Select name="status" required>
              {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Alasan" required><Textarea name="reason" required /></Field>
          <div className="flex justify-end"><SubmitButton>Simpan status</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

/** Admin mengatur password login affiliate: ketik sendiri atau buat acak, lalu sampaikan ke affiliate. */
export function AffiliatePasswordButton({ id, email, size = "md" }: { id: number; email: string; size?: "sm" | "md" }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const generate = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const buf = crypto.getRandomValues(new Uint32Array(12));
    const v = Array.from(buf, (n) => chars[n % chars.length]).join("");
    setPw(v); setPw2(v); setShow(true);
  };
  return (
    <Modal title="Ubah password affiliate" trigger={(open) => <Button variant="secondary" size={size} onClick={open}><KeyRound className="h-4 w-4" /> Ubah Password</Button>}>
      {(close) => (
        <ActionForm action={setAffiliatePassword} resetOnSuccess onSuccess={() => { setPw(""); setPw2(""); setShow(false); }} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-slate-600">Atur password baru untuk <b>{email}</b>. Password lama langsung tidak berlaku. Sampaikan password baru secara pribadi dan sarankan affiliate menggantinya di menu Profil.</p>
          <Field label="Password baru" hint="Minimal 8 karakter.">
            <div className="flex gap-2">
              <Input type={show ? "text" : "password"} name="password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required autoComplete="new-password" />
              <Button type="button" variant="secondary" onClick={() => setShow((v) => !v)} aria-label={show ? "Sembunyikan" : "Tampilkan"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
              <Button type="button" variant="secondary" onClick={generate} title="Buat password acak"><Dices className="h-4 w-4" /></Button>
            </div>
          </Field>
          <Field label="Ulangi password baru">
            <Input type={show ? "text" : "password"} name="password2" value={pw2} onChange={(e) => setPw2(e.target.value)} minLength={8} required autoComplete="new-password" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close}>Tutup</Button>
            <SubmitButton>Simpan password</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
