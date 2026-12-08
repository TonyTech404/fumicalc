import { Suspense } from "react";
import { InspectionSummary } from "@/components/app/inspection-summary";

export const metadata = { title: "Summary · FumiCalc" };

export default function SummaryPage() {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <InspectionSummary />
    </Suspense>
  );
}
