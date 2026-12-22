export interface Shop {
  name: string;
  phone: string;
  address: string;
  hours: string;
  /** Closing time by weekday, Sunday first, for short texts ("open until 7pm"). */
  closesAt: string[];
  lateFeePerDay: number;
  lateFeeCapDays: number;
  /** Where the reminder call transfers to when the customer presses 2. */
  transferPhone: string;
}

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const SHOP: Shop = {
  name: "Robbie & Co.",
  phone: "212.904.1384",
  address: "149 West 36th Street, New York, NY 10018 (between 7th Ave & Broadway)",
  hours: "Mon-Fri 10am-7pm, Sat 10am-6:30pm, Sun 10am-6pm",
  closesAt: ["6pm", "7pm", "7pm", "7pm", "7pm", "7pm", "6:30pm"],
  lateFeePerDay: num(process.env.LATE_FEE_PER_DAY, 40),
  lateFeeCapDays: num(process.env.LATE_FEE_CAP_DAYS, 10),
  transferPhone: process.env.SHOP_PHONE_NUMBER || "+12129041384",
};

/** Rental packages from robbiesuitsnyc.com (rentals page and packages PDF). Price is editable per rental. */
export const PACKAGES = [
  { id: "full", name: "Full package", price: 243, note: "Jacket, pants, shirt, vest or cummerbund, tie, studs, cufflinks, shoes" },
  { id: "jacket-pants", name: "Jacket and pants", price: 179, note: "Jacket and pants only" },
  { id: "kids", name: "Kids package", price: 179, note: "Full package, sizes 18B and smaller" },
  { id: "custom", name: "Custom price", price: 0, note: "Enter the amount" },
] as const;

/** Deposit that holds a rental more than 30 days out (shop FAQ). */
export const DEFAULT_DEPOSIT = 100;
