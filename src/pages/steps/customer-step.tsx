import { MapPin } from "lucide-react"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { StepHeading } from "@/components/pricer/step-heading"
import { regionFor } from "@/lib/pricing"
import { useQuoteContext } from "@/pages/use-quote-context"
import { useQuotes, type Customer } from "@/store/quote"

/** Fields that must be filled before moving on. */
export function customerErrors(c: Customer) {
  const errors: { field: keyof Customer; message: string }[] = []
  if (!c.name.trim()) errors.push({ field: "name", message: "Enter the homeowner's name." })
  if (!/^\d{5}$/.test(c.zip.trim())) errors.push({ field: "zip", message: "Enter a 5-digit ZIP code. Site work is priced by area." })
  return errors
}

export function CustomerStep() {
  const { quote, showErrors } = useQuoteContext()
  const updateCustomer = useQuotes((s) => s.updateCustomer)
  const c = quote.customer
  const errors = showErrors ? customerErrors(c) : []
  const err = (f: keyof Customer) => errors.find((e) => e.field === f)?.message
  const set = (patch: Partial<Customer>) => updateCustomer(quote.id, patch)

  // Parkinson's law: the ZIP fills in city and state, so nobody types them.
  const onZip = (zip: string) => {
    const clean = zip.replace(/\D/g, "").slice(0, 5)
    const region = regionFor(clean)
    set(region ? { zip: clean, city: region.city, state: region.state } : { zip: clean })
  }
  const region = regionFor(c.zip)

  return (
    <div className="grid max-w-3xl gap-8">
      <StepHeading step="customer" aside="Only the name and ZIP are needed to price a room." />

      <section className="grid gap-4 sm:grid-cols-2">
        <Field label="Homeowner name" htmlFor="name" error={err("name")} className="sm:col-span-2">
          <Input id="name" autoComplete="name" placeholder="e.g. Dana Kowalczyk" value={c.name} aria-invalid={!!err("name")} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Email" htmlFor="email" hint="The proposal is sent here.">
          <Input id="email" type="email" inputMode="email" autoComplete="email" placeholder="e.g. dana@example.com" value={c.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Phone" htmlFor="phone">
          <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="e.g. (630) 555-0148" value={c.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
      </section>

      <section className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field label="Street address" htmlFor="street">
          <Input id="street" autoComplete="street-address" placeholder="e.g. 418 Orchard Ln" value={c.street} onChange={(e) => set({ street: e.target.value })} />
        </Field>
        <Field
          label="ZIP code"
          htmlFor="zip"
          error={err("zip")}
          hint={region ? `Site work priced for ${region.city}, ${region.state}` : "City and state fill in from the ZIP."}
        >
          <Input id="zip" inputMode="numeric" autoComplete="postal-code" placeholder="e.g. 60540" value={c.zip} aria-invalid={!!err("zip")} onChange={(e) => onZip(e.target.value)} />
        </Field>
        <Field label="City" htmlFor="city">
          <Input id="city" autoComplete="address-level2" value={c.city} onChange={(e) => set({ city: e.target.value })} />
        </Field>
        <Field label="State" htmlFor="state">
          <Input id="state" autoComplete="address-level1" maxLength={2} value={c.state} onChange={(e) => set({ state: e.target.value.toUpperCase() })} />
        </Field>
      </section>

      {region && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="size-4" />
          {region.factor === 1 ? "Standard site-work rates apply here." : `Site work in this area is ${Math.round(Math.abs(region.factor - 1) * 100)}% ${region.factor > 1 ? "above" : "below"} standard rates.`}
        </p>
      )}
    </div>
  )
}
