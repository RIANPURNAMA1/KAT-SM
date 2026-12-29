"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/components/forms";
import { DateTimeField } from "@/components/DateTimeField";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { submitEventProposal } from "@/app/member/proposal-actions";

type Area = { code: string; name: string };

/** Daftar wilayah dari proxy wilayah.id. */
function useAreas(path: string | null) {
  const [state, setState] = useState<{ path: string | null; list: Area[]; failed: boolean }>({ path: null, list: [], failed: false });
  useEffect(() => {
    if (!path) return;
    let live = true;
    fetch(`/api/wilayah/${path}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j) => live && setState({ path, list: j.data ?? [], failed: false }))
      .catch(() => live && setState({ path, list: [], failed: true }));
    return () => { live = false; };
  }, [path]);
  const ready = state.path === path;
  return { list: ready ? state.list : [], loading: Boolean(path) && !ready, failed: ready && state.failed };
}

/** Nilai pilihan "tulis sendiri"; diawali spasi supaya tidak mungkin sama dengan nama di daftar. */
const TULIS = " tulis-sendiri";

export function EventProposalForm({ categoryLabel, speakers }: { categoryLabel: string; speakers: string[] }) {
  const t = useTranslations("panitia.form");
  const locale = useLocale();
  const dtText = {
    date: t("dt.date"), hour: t("dt.hour"), minute: t("dt.minute"), hourShort: t("dt.hourShort"),
    minuteShort: t("dt.minuteShort"), clear: t("dt.clear"), hint: t("dt.hint"),
  };
  const [prov, setProv] = useState<Area | null>(null);
  const [reg, setReg] = useState<Area | null>(null);
  const [speaker, setSpeaker] = useState("");
  const provs = useAreas("provinces.json");
  const regs = useAreas(prov ? `regencies/${prov.code}.json` : null);
  return (
    <ActionForm action={submitEventProposal} resetOnSuccess errorModal className="grid gap-4 sm:grid-cols-2">
      <Field label={t("name")} required className="sm:col-span-2">
        <Input name="name" required minLength={3} maxLength={200} placeholder="Seminar Bisnis di Korea — Bandung" />
      </Field>
      <Field label={t("slug")} hint={t("slugHint")}>
        <Input name="slug" maxLength={200} placeholder="seminar-bdk-bandung" />
      </Field>
      <Field label={t("category")} required>
        <Input value={categoryLabel} readOnly disabled />
      </Field>
      <Field label={t("speaker")} required className="sm:col-span-2">
        <Select required value={speaker} onChange={(e) => setSpeaker(e.target.value)}>
          <option value="">{t("chooseSpeaker")}</option>
          {speakers.map((x) => <option key={x} value={x}>{x}</option>)}
          <option value={TULIS}>{t("writeSpeaker")}</option>
        </Select>
      </Field>
      {speaker === TULIS ? (
        <Field label={t("speakerName")} required className="sm:col-span-2">
          <Input name="speaker" required autoFocus minLength={3} maxLength={150} placeholder={t("speakerPlaceholder")} />
        </Field>
      ) : (
        <input type="hidden" name="speaker" value={speaker} />
      )}
      <DateTimeField label={t("startAt")} name="startAt" required locale={locale} text={dtText} />
      <DateTimeField label={t("endAt")} name="endAt" locale={locale} text={dtText} />
      <input type="hidden" name="province" value={prov?.name ?? ""} />
      <input type="hidden" name="regency" value={reg?.name ?? ""} />
      <Field label={t("province")} required>
        <Select required value={prov?.code ?? ""} onChange={(e) => { setProv(provs.list.find((x) => x.code === e.target.value) ?? null); setReg(null); }}>
          <option value="">{provs.loading ? t("loading") : t("chooseProvince")}</option>
          {provs.list.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
        </Select>
      </Field>
      <Field label={t("regency")} required>
        <Select required disabled={!prov} value={reg?.code ?? ""} onChange={(e) => setReg(regs.list.find((x) => x.code === e.target.value) ?? null)}>
          <option value="">{regs.loading ? t("loading") : t("chooseRegency")}</option>
          {regs.list.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
        </Select>
      </Field>
      <Field label={t("address")} required className="sm:col-span-2">
        <Textarea name="address" required minLength={5} maxLength={200} placeholder={t("addressPlaceholder")} />
      </Field>
      {(provs.failed || regs.failed) && <p role="alert" className="text-xs text-rose-600 sm:col-span-2">{t("areaError")}</p>}
      <Field label={t("capacity")} required hint={t("capacityHint")}>
        <Input type="number" name="capacity" required min={1} max={1000000} inputMode="numeric" />
      </Field>
      <div className="sm:col-span-2"><SubmitButton className="w-full sm:w-auto">{t("submit")}</SubmitButton></div>
    </ActionForm>
  );
}
