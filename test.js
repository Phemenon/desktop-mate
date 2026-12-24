const { GoogleGenAI } = require("@google/genai");
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function main() {
  const res = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: "สวัสดี แนะนำตัวหน่อย",
  });
  console.log(res.text);
}
main();