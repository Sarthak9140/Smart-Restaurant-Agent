import express from "express";
import dotenv from "dotenv";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import {
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";
import path from "path";
import cors from "cors";

dotenv.config();
const port = 3000;
const app = express();
app.use(express.json());
app.use(cors());

const __dirname = path.resolve();

// Step 1 - Model
const model = new ChatGoogleGenerativeAI({
  model: "gemini-2.5-flash",
  maxOutputTokens: 2048,
  temperature: 0.7,
  apiKey: process.env.GOOGLE_API_KEY,
});

// Step 2 - Menu data (your tool logic, called manually)
const menus = {
  breakfast: "Pancakes, avocado toast, omelette, cappuccino",
  lunch: "Grilled chicken, pasta alfredo, Caesar salad, garlic bread",
  dinner: "Sushi, ramen, stir-fried noodles, dim sum",
  snacks: "Nachos, french fries, burgers, muffins",
};

function getMenu(category) {
  const key = (category || "").toLowerCase().trim();
  return menus[key] || null;
}

// Step 3 - Detect category from user message directly
function detectCategory(input) {
  const text = input.toLowerCase();
  if (text.includes("breakfast")) return "breakfast";
  if (text.includes("lunch")) return "lunch";
  if (text.includes("dinner")) return "dinner";
  if (text.includes("snack")) return "snacks";
  return null;
}

// Routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "client.html"));
});

app.post("/api/chat", async (req, res) => {
  const userInput = req.body.input;
  console.log("User input:", userInput);

  try {
    // ✅ Step 1 - Check if user is asking about a menu category
    const category = detectCategory(userInput);

    if (category) {
      // ✅ Step 2 - Directly return menu without going through agent
      const menuResult = getMenu(category);
      const reply = `Here is today's ${category} menu: ${menuResult}`;
      console.log("Menu reply:", reply);
      return res.json({ output: reply });
    }

    // ✅ Step 3 - For all other questions, use Gemini directly (no agent)
    const result = await model.invoke([
      {
        role: "system",
        content: `You are a helpful restaurant assistant for La Maison restaurant.
        You know these menus:
        - Breakfast: ${menus.breakfast}
        - Lunch: ${menus.lunch}
        - Dinner: ${menus.dinner}
        - Snacks: ${menus.snacks}
        Answer questions about the restaurant, menu, reservations, and food politely.`,
      },
      {
        role: "user",
        content: userInput,
      },
    ]);

    // ✅ Step 4 - Extract text from Gemini 2.5 response (handles array output)
    let output = "I could not find a valid answer.";

    if (typeof result.content === "string") {
      output = result.content;
    } else if (Array.isArray(result.content)) {
      output =
        result.content
          .filter((b) => b.type === "text" && b.text)
          .map((b) => b.text)
          .join("") || "No response found.";
    }

    console.log("Gemini reply:", output);
    return res.json({ output });
  } catch (err) {
    console.error("Error:", err);
    return res.status(500).json({ output: "Something went wrong." });
  }
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
