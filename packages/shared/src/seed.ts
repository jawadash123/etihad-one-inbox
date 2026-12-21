import { Dealer, Due, Owner, Plot, StaffUser } from "./types";

/**
 * Seed data shared by the API (in-memory repository adapter, used when
 * DATABASE_URL is unset) and the MCP server. The Postgres production path
 * mirrors these tables via prisma/schema.prisma.
 */

export const SEED_USERS: StaffUser[] = [
  { email: "sales@etihad.local", name: "Sales Desk", department: "sales", password: "etihad123" },
  { email: "finance@etihad.local", name: "Finance Desk", department: "finance", password: "etihad123" },
  { email: "recovery@etihad.local", name: "Recovery Desk", department: "recovery", password: "etihad123" },
  { email: "support@etihad.local", name: "Support Desk", department: "support", password: "etihad123" },
  { email: "marketing@etihad.local", name: "Marketing Desk", department: "marketing", password: "etihad123" },
  { email: "transfer@etihad.local", name: "Transfer Desk", department: "transfer", password: "etihad123" },
];

export const SEED_PLOTS: Plot[] = [
  { id: "A-118", block: "A", sizeMarla: 5, status: "available", pricePkr: 4400000 },
  { id: "A-133", block: "A", sizeMarla: 5, status: "sold", pricePkr: 4200000, ownerName: "Shazia Bibi" },
  { id: "A-204", block: "A", sizeMarla: 10, status: "available", pricePkr: 7900000 },
  { id: "A-310", block: "A", sizeMarla: 5, status: "booked", pricePkr: 4500000, ownerName: "Bilal Hussain" },
  { id: "B-117", block: "B", sizeMarla: 10, status: "sold", pricePkr: 7600000, ownerName: "Zubair Ahmed" },
  { id: "B-220", block: "B", sizeMarla: 5, status: "available", pricePkr: 4300000 },
  { id: "B-315", block: "B", sizeMarla: 10, status: "sold", pricePkr: 7800000, ownerName: "Farhan Sheikh" },
  { id: "B-402", block: "B", sizeMarla: 5, status: "available", pricePkr: 4100000 },
  { id: "C-105", block: "C", sizeMarla: 5, status: "available", pricePkr: 4000000 },
  { id: "C-218", block: "C", sizeMarla: 10, status: "sold", pricePkr: 7500000, ownerName: "Nadia Aslam" },
  { id: "C-330", block: "C", sizeMarla: 5, status: "booked", pricePkr: 4250000, ownerName: "Omar Farooq" },
  { id: "D-112", block: "D", sizeMarla: 10, status: "available", pricePkr: 8000000 },
  { id: "D-226", block: "D", sizeMarla: 10, status: "available", pricePkr: 7700000 },
  { id: "D-340", block: "D", sizeMarla: 5, status: "available", pricePkr: 4350000 },
  { id: "D-455", block: "D", sizeMarla: 10, status: "sold", pricePkr: 8200000, ownerName: "Kamran Ali" },
];

export const SEED_OWNERS: Owner[] = [
  { name: "Zubair Ahmed", phone: "0322-1112233", plotIds: ["B-117"] },
  { name: "Shazia Bibi", phone: "0333-4445566", plotIds: ["A-133"] },
  { name: "Bilal Hussain", phone: "0300-7778899", plotIds: ["A-310"] },
  { name: "Farhan Sheikh", phone: "0345-2223344", plotIds: ["B-315"] },
  { name: "Nadia Aslam", phone: "0321-5556677", plotIds: ["C-218"] },
  { name: "Omar Farooq", phone: "0313-8889900", plotIds: ["C-330"] },
  { name: "Kamran Ali", phone: "0301-1234567", plotIds: ["D-455"] },
];

export const SEED_DEALERS: Dealer[] = [
  { name: "Rehmat Estate", contactPerson: "Imran", phone: "0321-9998877" },
  { name: "City Properties", contactPerson: "Hassan Raza", phone: "0300-5554433" },
  { name: "Al-Noor Associates", contactPerson: "Sana Tariq", phone: "0334-6667788" },
];

export const SEED_DUES: Due[] = [
  { plotId: "B-117", ownerName: "Zubair Ahmed", installmentsDue: 3, amountDuePkr: 450000, nextDueDate: "2026-12-25" },
  { plotId: "A-133", ownerName: "Shazia Bibi", installmentsDue: 1, amountDuePkr: 120000, nextDueDate: "2026-12-10" },
  { plotId: "B-315", ownerName: "Farhan Sheikh", installmentsDue: 2, amountDuePkr: 300000, nextDueDate: "2027-01-05" },
  { plotId: "C-218", ownerName: "Nadia Aslam", installmentsDue: 1, amountDuePkr: 150000, nextDueDate: "2026-12-28" },
  { plotId: "D-455", ownerName: "Kamran Ali", installmentsDue: 4, amountDuePkr: 600000, nextDueDate: "2026-12-20" },
];

/** The five brief examples, then extra samples, processed at API startup. */
export const SEED_MESSAGES: { text: string; channel: "text" | "voice" | "image" }[] = [
  {
    channel: "text",
    text: "AoA sir. Plot A-118 5 marla book kar dein. Client: Usman Tariq 0321-4455667. Price 44 lac, token 3 lac cash. 3 saal ki installments. Rehmat Estate - Imran",
  },
  {
    channel: "text",
    text: "Salam, plot A-133. Maine 5 Dec ko installment jama karwa di thi phir bhi late fee lagi hai. Aur gali ki street light 1 hafte se band hai.",
  },
  {
    channel: "text",
    text: "B-117 owner Zubair Ahmed, 3 installments due. 25 Dec tak 1 lakh dene ka wada kiya hai, baqi January mein.",
  },
  {
    channel: "text",
    text: "Hi, saw your ad for 5 marla plots. Budget around 40 lakh. Please call 0312-9988776. - Ahmed Raza",
  },
  {
    channel: "voice",
    text: "Unhein Block C mein... nahi nahi, Block D mein 10 marla chahiye, budget 75 se 80 lac.",
  },
  {
    channel: "text",
    text: "Assalam o alaikum, D-455 Kamran Ali ki 4 installments overdue hain, total 6 lac due hai. Call par kaha hai 20 Dec tak 2 lac de dega.",
  },
  {
    channel: "text",
    text: "Complaint: C-218 ke samne sewerage ka pani khara hai, 3 din se badbu aa rahi hai. Nadia Aslam 0321-5556677",
  },
  {
    channel: "text",
    text: "Facebook ad se aya hoon, 10 marla plot mein interested hoon, budget 78 lakh hai. Mera naam Hamza Sheikh, number 0305-1122334",
  },
  {
    channel: "text",
    text: "Plot B-315 ka file transfer karwana hai Farhan Sheikh se apne bhai ke naam. Possession bhi chahiye. Phone 0345-2223344",
  },
  {
    channel: "image",
    text: "Bank deposit slip: Plot A-310, Bilal Hussain, installment amount Rs 150,000, dated 18 Dec, challan no 4471",
  },
  {
    channel: "text",
    text: "Sir B-220 5 marla available hai? Client Sana Iqbal 0336-7788990 ko booking karni hai, price 43 lac, token 2 lac, City Properties - Hassan Raza",
  },
  {
    channel: "text",
    text: "Mera naam Ali Hamza hai, Block B mein 5 marla chahiye, budget 42 lac tak hai, number 0324-5566778",
  },
];
