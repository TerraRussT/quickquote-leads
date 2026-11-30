import { steps, type StepSlug } from "@/components/pricer/steps"

export function StepHeading({ step, aside }: { step: StepSlug; aside?: React.ReactNode }) {
  const i = steps.findIndex((s) => s.slug === step)
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <p className="text-eyebrow">
          Step {i + 1} of {steps.length}
        </p>
        <h1 className="mt-1.5 text-title">{steps[i].title}</h1>
      </div>
      {aside && <p className="text-caption">{aside}</p>}
    </div>
  )
}
