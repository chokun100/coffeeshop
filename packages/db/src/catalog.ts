/**
 * Cafe Station menu.
 * Prices are size M, in satang (baht × 100), set from mid-range Bangkok cafes
 * in 2025: neighborhood specialty (Pour Over Lab, Notbaddays) through
 * pastry cafes (160 pastry) and published latte prices (Rise 90, Roots 120,
 * Wallflower 130). Iced drinks are about 10 baht above the hot version.
 * VAT 7% is included in the shelf price, which is the usual restaurant rule.
 */

const img = (file: string) => `/images/menu/${file}`;

export type CatalogCategory = {
  name: string;
  renameFrom?: string;
  description: string;
  position: number;
  imageUrl: string;
};

export type CatalogItem = {
  name: string;
  matchNames: string[];
  description: string;
  priceCents: number;
  categoryName: string;
  position: number;
  imageUrl: string;
};

export const catalogCategories: CatalogCategory[] = [
  {
    name: "Espresso",
    description: "กาแฟดำจากเอสเปรสโซ่ ราคาไซส์ M",
    position: 1,
    imageUrl: img("beans.jpg"),
  },
  {
    name: "Milk Coffee",
    renameFrom: "Milk",
    description: "เอสเปรสโซ่กับนมร้อน ราคาไซส์ M",
    position: 2,
    imageUrl: img("cappuccino.jpg"),
  },
  {
    name: "Iced",
    description: "กาแฟเย็น ราคาไซส์ M สูงกว่าแก้วร้อนประมาณ 10 บาท",
    position: 3,
    imageUrl: img("iced.jpg"),
  },
  {
    name: "Signature",
    renameFrom: "Seasonal",
    description: "เมนูประจำร้าน สูตรไทยและแก้วพิเศษ",
    position: 4,
    imageUrl: img("orange.jpg"),
  },
  {
    name: "Non-Coffee",
    description: "ชา นม โกโก้ และน้ำปั่น",
    position: 5,
    imageUrl: img("matcha.jpg"),
  },
  {
    name: "Bakery",
    description: "เบเกอรีอบสด ขายเป็นชิ้น",
    position: 6,
    imageUrl: img("pastry.jpg"),
  },
];

export const catalogItems: CatalogItem[] = [
  {
    name: "Espresso · เอสเปรสโซ",
    matchNames: ["Espresso", "Espresso · เอสเปรสโซ"],
    description: "ช็อตเอสเปรสโซ่เข้ม ครีมาหนานุ่ม",
    priceCents: 6500,
    categoryName: "Espresso",
    position: 1,
    imageUrl: img("espresso.jpg"),
  },
  {
    name: "Ristretto · ริสเตรตโต",
    matchNames: ["Ristretto", "Ristretto · ริสเตรตโต"],
    description: "ช็อตสั้น เข้มกว่าเอสเปรสโซ่ปกติ",
    priceCents: 7000,
    categoryName: "Espresso",
    position: 2,
    imageUrl: img("espresso.jpg"),
  },
  {
    name: "Doppio · ดอปปิโอ",
    matchNames: ["Doppio", "Doppio · ดอปปิโอ"],
    description: "เอสเปรสโซ่สองช็อต",
    priceCents: 8500,
    categoryName: "Espresso",
    position: 3,
    imageUrl: img("espresso.jpg"),
  },
  {
    name: "Americano · อเมริกาโน่",
    matchNames: ["Americano", "Americano · อเมริกาโน่"],
    description: "เอสเปรสโซ่ผสมน้ำร้อน ไม่ใส่น้ำตาล",
    priceCents: 7500,
    categoryName: "Espresso",
    position: 4,
    imageUrl: img("americano.jpg"),
  },
  {
    name: "Long Black · ลองแบล็ก",
    matchNames: ["Long Black", "Long Black · ลองแบล็ก"],
    description: "น้ำร้อนก่อน แล้วราดเอสเปรสโซ่สองช็อต",
    priceCents: 8000,
    categoryName: "Espresso",
    position: 5,
    imageUrl: img("americano.jpg"),
  },
  {
    name: "Macchiato · มัคคิอาโต",
    matchNames: ["Macchiato", "Macchiato · มัคคิอาโต"],
    description: "เอสเปรสโซ่แตะฟองนมบาง ๆ",
    priceCents: 8500,
    categoryName: "Espresso",
    position: 6,
    imageUrl: img("macchiato.jpg"),
  },
  {
    name: "Latte · ลาเต้",
    matchNames: ["Latte", "Latte · ลาเต้"],
    description: "เอสเปรสโซ่กับนมร้อนและฟองนมบาง",
    priceCents: 9500,
    categoryName: "Milk Coffee",
    position: 1,
    imageUrl: img("heart.jpg"),
  },
  {
    name: "Cappuccino · คาปูชิโน่",
    matchNames: ["Cappuccino", "Cappuccino · คาปูชิโน่"],
    description: "เอสเปรสโซ่ นมร้อน และฟองนมในสัดส่วนใกล้กัน",
    priceCents: 9500,
    categoryName: "Milk Coffee",
    position: 2,
    imageUrl: img("cappuccino.jpg"),
  },
  {
    name: "Flat White · แฟลตไวต์",
    matchNames: ["Flat White", "Flat White · แฟลตไวต์"],
    description: "เอสเปรสโซ่สองช็อตกับไมโครโฟมเนียน",
    priceCents: 10500,
    categoryName: "Milk Coffee",
    position: 3,
    imageUrl: img("heart.jpg"),
  },
  {
    name: "Mocha · มอคค่า",
    matchNames: ["Mocha", "Mocha · มอคค่า"],
    description: "เอสเปรสโซ่ โกโก้ และนมร้อน",
    priceCents: 11000,
    categoryName: "Milk Coffee",
    position: 4,
    imageUrl: img("cocoa.jpg"),
  },
  {
    name: "Cortado · คอร์ทาโด",
    matchNames: ["Cortado", "Cortado · คอร์ทาโด"],
    description: "เอสเปรสโซ่กับนมอุ่นปริมาณเท่ากัน",
    priceCents: 9000,
    categoryName: "Milk Coffee",
    position: 5,
    imageUrl: img("macchiato.jpg"),
  },
  {
    name: "Vanilla Latte · ลาเต้วานิลลา",
    matchNames: ["Vanilla Latte", "Vanilla Latte · ลาเต้วานิลลา"],
    description: "ลาเต้ร้อนใส่น้ำเชื่อมวานิลลา",
    priceCents: 11000,
    categoryName: "Milk Coffee",
    position: 6,
    imageUrl: img("heart.jpg"),
  },
  {
    name: "Caramel Latte · ลาเต้คาราเมล",
    matchNames: ["Caramel Latte", "Caramel Latte · ลาเต้คาราเมล"],
    description: "ลาเต้ร้อนใส่น้ำเชื่อมคาราเมล",
    priceCents: 11500,
    categoryName: "Milk Coffee",
    position: 7,
    imageUrl: img("cappuccino.jpg"),
  },
  {
    name: "Hazelnut Latte · ลาเต้เฮเซลนัท",
    matchNames: ["Hazelnut Latte", "Hazelnut Latte · ลาเต้เฮเซลนัท"],
    description: "ลาเต้ร้อนใส่น้ำเชื่อมเฮเซลนัท",
    priceCents: 11500,
    categoryName: "Milk Coffee",
    position: 8,
    imageUrl: img("heart.jpg"),
  },
  {
    name: "Iced Americano · อเมริกาโน่เย็น",
    matchNames: ["Iced Americano", "Iced Americano · อเมริกาโน่เย็น"],
    description: "เอสเปรสโซ่กับน้ำเย็นและน้ำแข็ง ไม่ใส่น้ำตาล",
    priceCents: 8500,
    categoryName: "Iced",
    position: 1,
    imageUrl: img("americano.jpg"),
  },
  {
    name: "Iced Latte · ลาเต้เย็น",
    matchNames: ["Iced Latte", "Iced Latte · ลาเต้เย็น"],
    description: "เอสเปรสโซ่ นมเย็น และน้ำแข็ง",
    priceCents: 10500,
    categoryName: "Iced",
    position: 2,
    imageUrl: img("latte.jpg"),
  },
  {
    name: "Iced Mocha · มอคค่าเย็น",
    matchNames: ["Iced Mocha", "Iced Mocha · มอคค่าเย็น"],
    description: "ลาเต้เย็นผสมโกโก้",
    priceCents: 12000,
    categoryName: "Iced",
    position: 3,
    imageUrl: img("mocha.jpg"),
  },
  {
    name: "Iced Caramel Macchiato · คาราเมลมัคคิอาโต้เย็น",
    matchNames: ["Iced Caramel Macchiato", "Iced Caramel Macchiato · คาราเมลมัคคิอาโต้เย็น"],
    description: "นมเย็น วานิลลา เอสเปรสโซ่ และคาราเมล",
    priceCents: 12500,
    categoryName: "Iced",
    position: 4,
    imageUrl: img("iced.jpg"),
  },
  {
    name: "Cold Brew · โคลด์บรู",
    matchNames: ["Cold Brew", "Cold Brew · โคลด์บรู"],
    description: "กาแฟสกัดเย็น 12 ชั่วโมง รสละมุน",
    priceCents: 11000,
    categoryName: "Iced",
    position: 5,
    imageUrl: img("americano.jpg"),
  },
  {
    name: "Nitro Cold Brew · ไนโตรโคลด์บรู",
    matchNames: ["Nitro Cold Brew", "Nitro Cold Brew · ไนโตรโคลด์บรู"],
    description: "โคลด์บรูผสมไนโตรเจน เนื้อครีมโดยไม่ใส่นม",
    priceCents: 13000,
    categoryName: "Iced",
    position: 6,
    imageUrl: img("americano.jpg"),
  },
  {
    name: "Es-Yen · เอสเย็น",
    matchNames: ["Es-Yen · เอสเย็น"],
    description: "เอสเปรสโซ่ราดบนนมข้นหวานและน้ำแข็ง สูตรไทย",
    priceCents: 9000,
    categoryName: "Signature",
    position: 1,
    imageUrl: img("latte.jpg"),
  },
  {
    name: "Dirty · เดอร์ตี้",
    matchNames: ["Dirty · เดอร์ตี้"],
    description: "นมเย็น แล้วราดเอสเปรสโซ่สดให้ตัดชั้น",
    priceCents: 11500,
    categoryName: "Signature",
    position: 2,
    imageUrl: img("iced.jpg"),
  },
  {
    name: "Milk Tea · ชานมไข่มุก",
    matchNames: ["Milk Tea · ชานมไข่มุก"],
    description: "ชานมเย็นกับไข่มุก",
    priceCents: 8500,
    categoryName: "Non-Coffee",
    position: 1,
    imageUrl: img("thaitea.jpg"),
  },
  {
    name: "Matcha Latte · มัทฉะลาเต้",
    matchNames: ["Matcha Latte · มัทฉะลาเต้"],
    description: "มัทฉะชงกับนม โทนชาเขียว ไม่ใช่ไซรัป",
    priceCents: 12000,
    categoryName: "Non-Coffee",
    position: 2,
    imageUrl: img("matcha.jpg"),
  },
  {
    name: "Cocoa · โกโก้",
    matchNames: ["Cocoa · โกโก้"],
    description: "โกโก้ร้อนกับนมสด",
    priceCents: 8000,
    categoryName: "Non-Coffee",
    position: 3,
    imageUrl: img("cocoa.jpg"),
  },
  {
    name: "Fresh Milk · นมสด",
    matchNames: ["Fresh Milk · นมสด"],
    description: "นมสดร้อนหรือเย็น",
    priceCents: 7000,
    categoryName: "Non-Coffee",
    position: 4,
    imageUrl: img("milk.jpg"),
  },
  {
    name: "Lemon Tea · ชามะนาว",
    matchNames: ["Lemon Tea · ชามะนาว"],
    description: "ชาดำเย็น มะนาว และน้ำแข็ง",
    priceCents: 7500,
    categoryName: "Non-Coffee",
    position: 5,
    imageUrl: img("citrus.jpg"),
  },
  {
    name: "Hot Tea · ชาร้อน",
    matchNames: ["Hot Tea · ชาร้อน"],
    description: "ชาดำร้อน ไม่ใส่นม",
    priceCents: 6500,
    categoryName: "Non-Coffee",
    position: 6,
    imageUrl: img("hot-tea.jpg"),
  },
  {
    name: "Orange Juice · น้ำส้ม",
    matchNames: ["Orange Juice · น้ำส้ม"],
    description: "น้ำส้มคั้นสด",
    priceCents: 7500,
    categoryName: "Non-Coffee",
    position: 7,
    imageUrl: img("orange.jpg"),
  },
  {
    name: "Mango Smoothie · มะม่วงปั่น",
    matchNames: ["Mango Smoothie · มะม่วงปั่น"],
    description: "มะม่วงปั่นกับน้ำแข็ง",
    priceCents: 9500,
    categoryName: "Non-Coffee",
    position: 8,
    imageUrl: img("mango.jpg"),
  },
  {
    name: "Berry Smoothie · เบอร์รี่สมูทตี้",
    matchNames: ["Berry Smoothie · เบอร์รี่สมูทตี้"],
    description: "เบอร์รี่รวมปั่น",
    priceCents: 9500,
    categoryName: "Non-Coffee",
    position: 9,
    imageUrl: img("berry.jpg"),
  },
  {
    name: "Butter Croissant · ครัวซองต์เนย",
    matchNames: ["Butter Croissant · ครัวซองต์เนย"],
    description: "ครัวซองต์เนยแท้ อบสด",
    priceCents: 8500,
    categoryName: "Bakery",
    position: 1,
    imageUrl: img("croissant.jpg"),
  },
  {
    name: "Chocolate Chip Cookie · คุกกี้ช็อกโกแลต",
    matchNames: ["Chocolate Chip Cookie · คุกกี้ช็อกโกแลต"],
    description: "คุกกี้ช็อกโกแลตชิป หนึ่งชิ้น",
    priceCents: 6500,
    categoryName: "Bakery",
    position: 2,
    imageUrl: img("cookie.jpg"),
  },
  {
    name: "Chocolate Cake · เค้กช็อกโกแลต",
    matchNames: ["Chocolate Cake · เค้กช็อกโกแลต"],
    description: "เค้กช็อกโกแลตหนึ่งชิ้น",
    priceCents: 7500,
    categoryName: "Bakery",
    position: 3,
    imageUrl: img("cake.jpg"),
  },
  {
    name: "Ice Cream Cone · ไอศกรีมโคน",
    matchNames: ["Ice Cream Cone · ไอศกรีมโคน"],
    description: "ไอศกรีมโคนสองสกู๊ป",
    priceCents: 5500,
    categoryName: "Bakery",
    position: 4,
    imageUrl: img("icecream.jpg"),
  },
];

export const retiredItemNames = [
  "Pumpkin Spice Latte",
  "Peppermint Mocha",
  "Gingerbread Latte",
  "Eggnog Latte",
  "Affogato",
];

export const defaultCategories = catalogCategories.map(
  ({ name, description, position, imageUrl }) => ({
    name,
    description,
    position,
    imageUrl,
  }),
);

export const defaultMenuItems = catalogItems.map((item) => ({
  name: item.name,
  description: item.description,
  priceCents: item.priceCents,
  categoryId: catalogCategories.findIndex((category) => category.name === item.categoryName) + 1,
  position: item.position,
  imageUrl: item.imageUrl,
}));

export const shopProfile = {
  storeName: "Cafe Station",
  address: "สุขุมวิท แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ",
  email: "hello@cafestation.local",
  phone: "02-000-8890",
  currency: "THB",
  logoUrl: img("logo.jpg"),
  printHeader: "Cafe Station",
  printFooter: "ราคารวม VAT 7% แล้ว · เปิดทุกวัน 08:00–18:00 · ขอบคุณค่ะ",
  taxRatePercent: 7,
  taxInclusive: true,
  enableQrMenu: true,
  paymentMethods: "Cash,PromptPay QR,Card",
};

export const defaultTables = [
  { name: "โต๊ะ 1", maxSeats: 2 },
  { name: "โต๊ะ 2", maxSeats: 2 },
  { name: "โต๊ะ 3", maxSeats: 2 },
  { name: "โต๊ะ 4", maxSeats: 4 },
  { name: "โต๊ะ 5", maxSeats: 4 },
  { name: "โต๊ะ 6", maxSeats: 6 },
];

export const demoAdmin = {
  name: "Admin",
  email: "admin@cafestation.local",
  password: "CafeAdmin#2026",
  role: "admin" as const,
};
