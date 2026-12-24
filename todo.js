const { GoogleGenAI, Type } = require("@google/genai");
const fs = require("fs");
const readline = require("readline/promises");

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const FILE = "todos.json";

// ---------- 1. ฟังก์ชันจริง (โค้ดเราเป็นคนทำงาน) ----------
function loadTodos() {
  if (!fs.existsSync(FILE)) return [];
  return JSON.parse(fs.readFileSync(FILE, "utf8"));
}

function add_todo({ title, due }) {
  const todos = loadTodos();
  todos.push({ title, due: due || null, done: false });
  fs.writeFileSync(FILE, JSON.stringify(todos, null, 2));
  return { ok: true, total: todos.length };
}

function list_todos() {
  return { todos: loadTodos() };
}

const functions = { add_todo, list_todos };

// ---------- 2. คำอธิบายฟังก์ชันให้ AI รู้จัก ----------
const functionDeclarations = [
  {
    name: "add_todo",
    description: "เพิ่มงานลงใน todo list",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "ชื่องาน" },
        due: { type: Type.STRING, description: "วันกำหนดส่ง รูปแบบ YYYY-MM-DD" },
      },
      required: ["title"],
    },
  },
  {
    name: "list_todos",
    description: "ดูรายการงานทั้งหมด",
  },
];

// ---------- 3. ตั้งค่าบทสนทนา ----------
const now = new Date();
const today = now.toLocaleDateString("en-CA"); // YYYY-MM-DD
const weekday = now.toLocaleDateString("en-US", { weekday: "long" });

const chat = ai.chats.create({
  model: "gemini-3.8-flash",
  config: {
    systemInstruction: `คุณเป็นผู้ช่วยบนคอมพิวเตอร์ ตอบเป็นภาษาไทยสั้น ๆ วันนี้คือ ${weekday} ${today}`,
    tools: [{ functionDeclarations }],
  },
});

// ---------- 4. วนรับผลจาก AI จนกว่าจะตอบเป็นข้อความ ----------
async function ask(text) {
  let res = await chat.sendMessage({ message: text });

  for (let round = 0; round < 5 && res.functionCalls?.length; round++) {
    const results = res.functionCalls.map((call) => {
      console.log(`[AI เรียก ${call.name}]`, call.args);
      const fn = functions[call.name];
      const output = fn ? fn(call.args ?? {}) : { error: "ไม่มีฟังก์ชันนี้" };
      return { functionResponse: { id: call.id, name: call.name, response: output } };
    });
    res = await chat.sendMessage({ message: results });
  }

  return res.text;
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('พิมพ์ข้อความได้เลย (พิมพ์ "exit" เพื่อออก)');

  while (true) {
    const text = (await rl.question("คุณ: ")).trim();
    if (text === "exit") break;
    if (!text) continue;
    try {
      console.log("AI:", await ask(text));
    } catch (err) {
      console.error("เกิดข้อผิดพลาด:", err.message);
    }
  }
  rl.close();
}

main();