import {GoogleGenAI, Chat, Type, FunctionDeclaration} from "@google/genai";
import {ReceiptData} from "../types";

let ai: GoogleGenAI;

// Initialize AI client with provided API key
const initializeAI = (apiKey: string) => {
  try {
    ai = new GoogleGenAI({apiKey});
  } catch (error) {
    console.error("Failed to initialize GoogleGenAI:", error);
    throw error;
  }
};

/**
 * Processes a receipt image and extracts structured data.
 * @param apiKey The Google Gemini API key.
 * @param fileData Base64 encoded image data.
 * @param mimeType The MIME type of the image.
 * @returns A promise that resolves to the extracted ReceiptData.
 */
export async function processReceipt(
  apiKey: string,
  fileData: string,
  mimeType: string
): Promise<ReceiptData> {
  // Initialize AI if not already done or if API key changed
  if (!ai) {
    initializeAI(apiKey);
  }

  // FIX: Use a capable multimodal model for receipt analysis.
  const model = "gemini-2.5-flash";

  const textPart = {
    text: `You are an intelligent receipt processing agent. Your task is to accurately extract information from the provided receipt image. 
Extract all line items, including their name, quantity, and price. 
Also extract the subtotal, tax, tip, and final total of the receipt.
If any of these values (subtotal, tax, tip) are not explicitly present on the receipt, calculate them if possible or set them to 0. The quantity for items is usually 1 unless specified otherwise.
Provide the output strictly in the requested JSON format. Do not include any explanatory text or markdown formatting.`,
  };

  const imagePart = {
    inlineData: {
      data: fileData,
      mimeType: mimeType,
    },
  };

  const response = await ai.models.generateContent({
    model: model,
    contents: {parts: [textPart, imagePart]},
    config: {
      responseMimeType: "application/json",
      // FIX: Define a response schema to ensure structured JSON output.
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            description: "List of items on the receipt.",
            items: {
              type: Type.OBJECT,
              properties: {
                name: {type: Type.STRING, description: "Name of the item."},
                quantity: {
                  type: Type.INTEGER,
                  description: "Quantity of the item.",
                },
                price: {
                  type: Type.NUMBER,
                  description: "Total price for this line item.",
                },
              },
              required: ["name", "quantity", "price"],
            },
          },
          subtotal: {
            type: Type.NUMBER,
            description: "The subtotal before tax and tip.",
          },
          tax: {type: Type.NUMBER, description: "The total tax amount."},
          tip: {type: Type.NUMBER, description: "The total tip amount."},
          total: {type: Type.NUMBER, description: "The final total amount."},
        },
        required: ["items", "subtotal", "tax", "tip", "total"],
      },
    },
  });

  const jsonString = response.text;
  return JSON.parse(jsonString) as ReceiptData;
}

// FIX: Define a FunctionDeclaration for the model to call when the bill is split.
const updateBillSummaryDeclaration: FunctionDeclaration = {
  name: "updateBillSummary",
  description: "Updates the bill summary with what each person owes.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      summary: {
        type: Type.ARRAY,
        description: "List of each person's share of the bill.",
        items: {
          type: Type.OBJECT,
          properties: {
            personName: {type: Type.STRING, description: "The person's name."},
            total: {
              type: Type.NUMBER,
              description: "The total amount this person owes.",
            },
            items: {
              type: Type.ARRAY,
              description: "The items assigned to this person.",
              items: {
                type: Type.OBJECT,
                properties: {
                  name: {
                    type: Type.STRING,
                    description: "The name of the item.",
                  },
                  price: {
                    type: Type.NUMBER,
                    description:
                      "The price of the item this person is responsible for.",
                  },
                },
                required: ["name", "price"],
              },
            },
          },
          required: ["personName", "total", "items"],
        },
      },
    },
    required: ["summary"],
  },
};

/**
 * Creates a new chat session for splitting a bill.
 * @param apiKey The Google Gemini API key.
 * @param receiptData The processed data from the receipt.
 * @param numberOfPersons The number of people splitting the bill.
 * @returns A Chat instance.
 */
export function createBillSplitChat(
  apiKey: string,
  receiptData: ReceiptData,
  numberOfPersons: number
): Chat {
  // Initialize AI if not already done or if API key changed
  if (!ai) {
    initializeAI(apiKey);
  }

  const systemInstruction = `You are a friendly and helpful bill splitting assistant.
The user has uploaded a receipt with the following details:
- Items: ${receiptData.items
    .map((i) => `${i.quantity}x ${i.name} ($${i.price.toFixed(2)})`)
    .join(", ")}
- Subtotal: $${receiptData.subtotal.toFixed(2)}
- Tax: $${receiptData.tax.toFixed(2)}
- Tip: $${receiptData.tip.toFixed(2)}
- Total: $${receiptData.total.toFixed(2)}
- Number of people splitting: ${numberOfPersons}

Your task is to automatically split the bill among ${numberOfPersons} ${
    numberOfPersons === 1 ? "person" : "people"
  } based on user instructions. When the user provides information about who ordered what or how to split the bill, IMMEDIATELY process their request and call the 'updateBillSummary' function without asking for confirmation.

Key behaviors:
- If the user specifies names, use those exact names
- If the user doesn't specify names, use "Person 1", "Person 2", etc. up to "Person ${numberOfPersons}"
- If the user asks for an equal split, divide among all ${numberOfPersons} ${
    numberOfPersons === 1 ? "person" : "people"
  }
- Split tax and tip proportionally based on each person's share of the subtotal
- Process requests immediately and call 'updateBillSummary' right after explaining the split

Be conversational and friendly, but act decisively. Don't ask for confirmation - just split the bill as requested and update the summary.`;

  // FIX: Create a chat instance with a system instruction and function calling tool.
  return ai.chats.create({
    model: "gemini-2.5-flash",
    config: {
      systemInstruction,
      tools: [{functionDeclarations: [updateBillSummaryDeclaration]}],
    },
  });
}
