"use client";

import { KeyRound, Pencil, Plus } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { createResetLink, saveAdmin, saveRole } from "./actions";

export function AdminModal({ roles, initial }: {
  roles: { id: number; name: string }[];
  initial?: { id: number; name: string; email: string; roleId: number };
}) {
  return (
    <Modal
      title={initial ? "Ubah akun admin" : "Admin baru"}
      trigger={(open) => initial
        ? <Button variant="ghost" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>
        : <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Admin</Button>}
    >
      {(close) => (
        <ActionForm action={saveAdmin} onSuccess={close} className="space-y-4">
          {initial && <input type="hidden" name="id" value={initial.id} />}
          <Field label="Nama" required><Input name="name" defaultValue={initial?.name} required /></Field>
          <Field label="Email" required><Input type="email" name="email" defaultValue={initial?.email} required /></Field>
          <Field label="Role" required>
            <Select name="roleId" defaultValue={initial?.roleId ?? ""} required>
              <option value="">Pilih role</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </Field>
          <Field label={initial ? "Password baru (opsional)" : "Password"} required={!initial} hint="Minimal 8 karakter.">
            <Input type="password" name="password" minLength={8} required={!initial} autoComplete="new-password" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close}>Batal</Button>
            <SubmitButton>Simpan</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function ResetLinkModal({ id, email }: { id: number; email: string }) {
  return (
    <Modal
      title="Link reset password"
      trigger={(open) => <Button variant="ghost" size="sm" onClick={open}><KeyRound className="h-3.5 w-3.5" /> Reset</Button>}
    >
      {() => (
        <ActionForm action={createResetLink} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-slate-600">
            Buat link reset password untuk <b>{email}</b>. Link berlaku 1 jam, hanya ditampilkan sekali, dan link lama otomatis dinonaktifkan.
            Kirimkan link secara pribadi kepada admin tersebut.
          </p>
          <SubmitButton>Buat link</SubmitButton>
        </ActionForm>
      )}
    </Modal>
  );
}

export function RoleModal({ initial }: { initial?: { id: number; name: string; description: string | null } }) {
  return (
    <Modal
      title={initial ? "Ubah role" : "Role baru"}
      trigger={(open) => initial
        ? <Button variant="ghost" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>
        : <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Role</Button>}
    >
      {(close) => (
        <ActionForm action={saveRole} onSuccess={close} className="space-y-4">
          {initial && <input type="hidden" name="id" value={initial.id} />}
          <Field label="Nama role" required><Input name="name" defaultValue={initial?.name} required /></Field>
          <Field label="Deskripsi"><Textarea name="description" defaultValue={initial?.description ?? ""} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close}>Batal</Button>
            <SubmitButton>Simpan</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}
