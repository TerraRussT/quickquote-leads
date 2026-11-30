/**
 * WHO A QUOTE CAN BE FORWARDED TO (demo)
 * Four Seasons' head office is in Holbrook, NY. The showrooms and every person
 * here are made up for the demonstration; in a real build this list comes from
 * the licence and user accounts.
 */
export type Person = { id: string; name: string; role: string; email: string }
export type Location = { id: string; name: string; place: string; people: Person[] }

const p = (id: string, name: string, role: string): Person => ({ id, name, role, email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@fourseasons.example` })

export const LOCATIONS: Location[] = [
  {
    id: "hq",
    name: "Head office",
    place: "Holbrook, NY",
    people: [p("hq1", "Margaret Doyle", "National sales director"), p("hq2", "Kevin Ostrowski", "Estimating manager")],
  },
  {
    id: "tampa",
    name: "Tampa Bay showroom",
    place: "Tampa, FL",
    people: [p("fl1", "Carlos Mendes", "Sales director"), p("fl2", "Brianna Holt", "Design consultant"), p("fl3", "Dwayne Patterson", "Design consultant")],
  },
  {
    id: "orlando",
    name: "Orlando showroom",
    place: "Orlando, FL",
    people: [p("or1", "Tessa Nguyen", "Design consultant")],
  },
  {
    id: "chicago",
    name: "Chicagoland showroom",
    place: "Naperville, IL",
    people: [p("il1", "Greg Kaminski", "Showroom manager"), p("il2", "Alyssa Romero", "Design consultant")],
  },
  {
    id: "nj",
    name: "Central Jersey showroom",
    place: "Freehold, NJ",
    people: [p("nj1", "Frank DeLuca", "Design consultant")],
  },
  {
    id: "pa",
    name: "Main Line showroom",
    place: "King of Prussia, PA",
    people: [p("pa1", "Heather Walsh", "Sales director"), p("pa2", "Marcus Bell", "Design consultant")],
  },
  {
    id: "oh",
    name: "Columbus showroom",
    place: "Dublin, OH",
    people: [p("oh1", "Jenna Price", "Design consultant")],
  },
]

export const findPerson = (id: string) => {
  for (const l of LOCATIONS) {
    const person = l.people.find((x) => x.id === id)
    if (person) return { person, location: l }
  }
  return null
}
