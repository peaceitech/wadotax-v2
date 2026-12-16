"use client";

import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { accessModes, serviceTypes, workViews } from "@/lib/constants";
import { accessModeLabels, serviceLabels, workViewLabels } from "@/lib/labels";
import { WorkQueue } from "./work-queue";

// Filters that an address may set. Anything else in it is ignored.
const allowed = {
  view: { codes: workViews, labels: workViewLabels },
  service: { codes: serviceTypes, labels: serviceLabels },
  accessMode: { codes: accessModes, labels: accessModeLabels },
};

export function WorkPage() {
  const params = useSearchParams();
  const base = {};
  const names = [];
  for (const [key, { codes, labels }] of Object.entries(allowed)) {
    const value = params.get(key);
    if (!codes.includes(value)) continue;
    base[key] = value;
    names.push(labels[value]);
  }
  const title = names.join(" · ") || workViewLabels.all;
  return (
    <>
      <PageHeader title={title} />
      <WorkQueue key={title} title={title} base={base} />
    </>
  );
}
