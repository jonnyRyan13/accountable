// Sample deals shared by the three pipeline mockups, so they differ only in layout.
// "Today" in the mockups is 8 Dec 2026. Stage colors and usual probabilities are from docs/spec.md.

const STAGES = [
  { key: "new", name: "New", color: "#118AB2", ink: "#FFFFFF", open: true, deals: [
    { name: "Kestrel Logistics starter plan", org: "Kestrel Logistics", value: 18000, prob: 10, date: "22 Jan 2027" },
    { name: "Orchard Lane rebrand support", org: "Orchard Lane Bakery", value: 9500, prob: 10, date: "30 Jan 2027" },
    { name: "Summit Ridge onboarding", org: "Summit Ridge Clinics", value: 42000, prob: 10, date: "14 Feb 2027" },
    { name: "Tidewater audit", org: "Tidewater Marine", value: 27000, prob: 15, date: "28 Nov 2026", late: true },
  ] },
  { key: "qualified", name: "Qualified", color: "#FFC145", ink: "#073B4C", open: true, deals: [
    { name: "Northwind pilot", org: "Northwind Traders", value: 36000, prob: 25, date: "15 Jan 2027" },
    { name: "Pallas Robotics seats", org: "Pallas Robotics", value: 64000, prob: 25, date: "20 Jan 2027" },
    { name: "Marlow & Co retainer", org: "Marlow & Co", value: 22000, prob: 30, date: "9 Jan 2027" },
    { name: "Fenwick Schools license", org: "Fenwick Schools Trust", value: 51000, prob: 25, date: "3 Dec 2026", late: true },
  ] },
  { key: "proposal", name: "Proposal", color: "#F78C6B", ink: "#073B4C", open: true, deals: [
    { name: "Brightwater fleet upgrade", org: "Brightwater Transit", value: 128000, prob: 50, date: "19 Dec 2026" },
    { name: "Lumen Studio retainer", org: "Lumen Studio", value: 48000, prob: 60, date: "18 Dec 2026" },
    { name: "Castell Dental group plan", org: "Castell Dental", value: 75000, prob: 50, date: "5 Jan 2027" },
  ] },
  { key: "negotiation", name: "Negotiation", color: "#4F7482", ink: "#FFFFFF", open: true, deals: [
    { name: "Harbor Freight Lines renewal", org: "Harbor Freight Lines", value: 96000, prob: 75, date: "30 Nov 2026", late: true },
    { name: "Greyfield expansion", org: "Greyfield Insurance", value: 142000, prob: 80, date: "16 Dec 2026" },
    { name: "Ostrava Labs analytics", org: "Ostrava Labs", value: 58000, prob: 75, date: "23 Dec 2026" },
  ] },
  { key: "won", name: "Won", color: "#06D6A0", ink: "#073B4C", open: false, older: 31, deals: [
    { name: "Alder & Finch annual plan", org: "Alder & Finch", value: 54000, prob: 100, date: "8 Dec 2026" },
    { name: "Halden Foods rollout", org: "Halden Foods", value: 31000, prob: 100, date: "4 Dec 2026" },
    { name: "Quillon Legal seats", org: "Quillon Legal", value: 21000, prob: 100, date: "2 Dec 2026" },
    { name: "Wren & Vale support plan", org: "Wren & Vale", value: 12000, prob: 100, date: "1 Dec 2026" },
    { name: "Verity Health platform", org: "Verity Health", value: 67000, prob: 100, date: "21 Nov 2026" },
  ] },
  { key: "lost", name: "Lost", color: "#EF476F", ink: "#FFFFFF", open: false, older: 14, deals: [
    { name: "Verano Foods rollout", org: "Verano Foods", value: 44000, prob: 0, date: "3 Dec 2026" },
    { name: "Dunmore Hotels pilot", org: "Dunmore Hotels", value: 19000, prob: 0, date: "24 Nov 2026" },
  ] },
];

const usd = (n) => "USD " + Math.round(n).toLocaleString("en-US");
const total = (deals) => deals.reduce((sum, d) => sum + d.value, 0);
const expected = (deals) => deals.reduce((sum, d) => sum + (d.value * d.prob) / 100, 0);
const openDeals = STAGES.filter((s) => s.open).flatMap((s) => s.deals);
const esc = (text) => text.replace(/&/g, "&amp;");
