const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })

/** $48,326 */
export const money = (n: number) => usd.format(Math.round(n))

/** + $2,140 / − $1,385 / + $0 */
export const signedMoney = (n: number) => `${n < 0 ? "−" : "+"} ${usd.format(Math.abs(Math.round(n)))}`

/** 16′ 0″ */
export const feet = (ft: number) => {
  const whole = Math.floor(ft)
  const inches = Math.round((ft - whole) * 12)
  return `${whole}′ ${inches}″`
}
