import { Suspense } from "react";
import { InspectionEditor } from "@/components/app/inspection-editor";

export const metadata = { title: "Inspection · FumiCalc" };

export default function InspectionPage() {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <InspectionEditor />
    </Suspense>
  );
}
