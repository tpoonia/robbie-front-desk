export interface Shop {
  name: string;
  phone: string;
  address: string;
  hours: string;
  lateFeePerDay: number;
  lateFeeCapDays: number;
}

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const SHOP: Shop = {
  name: "Robbie & Co.",
  phone: "212.904.1384",
  address: "149 West 36th Street, New York, NY 10018 (between 7th Ave & Broadway)",
  hours: "Mon–Fri 10am–7pm, Sat 10am–6:30pm, Sun 10am–6pm",
  lateFeePerDay: num(process.env.LATE_FEE_PER_DAY, 40),
  lateFeeCapDays: num(process.env.LATE_FEE_CAP_DAYS, 10),
};
