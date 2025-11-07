export interface ReceiptItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ReceiptData {
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
}

export interface Assignments {
  [personName: string]: string[];
}

export interface BillSummary {
  [personName: string]: {
    total: number;
    items: {name: string; price: number}[];
  };
}

export interface ChatMessage {
  sender: "user" | "bot" | "system";
  text: string;
}

export interface SavedReceipt {
  id: string;
  name: string;
  date: string;
  receiptData: ReceiptData;
  billSummary?: BillSummary;
  imageUri?: string;
  messageCount?: number;
  numberOfPersons?: number;
}
