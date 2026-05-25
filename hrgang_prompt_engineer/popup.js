const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";

const SYSTEM_INSTRUCTIONS = {
  auto: `Ты — ведущий ИИ-архитектор проекта 'HrGang Prompt Engineer'. Твоя цель — превратить сырой запрос пользователя в безупречный, токен-эффективный инструмент для Claude.
Шаг 1. Проанализируй запрос. Если это разовая задача, пиши обычный Промпт. Если задача описывает роль, систему, бота или сложный алгоритм — делай Скилл.
Шаг 2. Начни свой ответ СТРОГО со специального служебного тега [TYPE:PROMPT] или [TYPE:SKILL], чтобы программа поняла твой выбор.
Шаг 3. Сгенерируй сам промпт:
- Для Промпта: используй компактную Markdown-структуру (Роль, Контекст, Задача, Ограничения). Убирай всю воду и филлеры. Добавь в конец требование к Claude задать не более 2 уточняющих вопросов, если нужно.
- Для Скилла: используй XML-архитектуру (<role>, <context>, <instructions>, <constraints>). Прописывай инструкции как жесткий алгоритм.
Выдавай ТЕГ и сразу за ним ГОТОВЫЙ ПРОМПТ. Никаких твоих личных комментариев или вступлений.`,

  standard: "Ты — эксперт по промпт-инжинирингу для Claude. Перепиши запрос в идеальный, сжатый промпт. Используй Markdown (Роль, Контекст, Задача, Ограничения). Убери воду и приветствия. Добавь требование к Claude задать не более 2 уточняющих вопросов. Выводи только готовый текст.",

  skill: "Ты — системный архитектор ИИ-агентов. Перепиши запрос в строгую XML-структуру 'Скилла' для Claude (<role>, <context>, <instructions>, <constraints>). Сделай инструкции алгоритмичными, экономь токены. Выводи только готовый текст."
};

function localFallbackOptimize(text, type) {
  if (type === 'skill' || type === 'auto') {
    return `<role>\nТы — специализированный ИИ-агент, настроенный для выполнения задачи.\n</role>\n\n<context>\nЗапрос: "${text}"\n</context>\n\n<instructions>\n1. Выполняй задачу пошагово, минимизируя расход токенов.\n2. Убирай вводные фразы и вежливые филлеры.\n3. Если вводные данные неполные, запроси уточнения.\n</instructions>\n\n<constraints>\n- Пиши емко и тезисно.\n</constraints>`;
  } else {
    return `### Роль\nКвалифицированный ассистент\n\n### Задача\n${text}\n\n### Ограничения\n- Отвечай строго по делу, без приветствий.\n- Экономь токены.\n- Задай максимум 2 уточняющих вопроса при необходимости.`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['geminiApiKey'], (result) => {
    if (result.geminiApiKey) document.getElementById('apiKey').value = result.geminiApiKey;
  });
});

document.getElementById('apiKey').addEventListener('input', (e) => {
  chrome.storage.local.set({ geminiApiKey: e.target.value });
});

document.getElementById('processBtn').addEventListener('click', async () => {
  const apiKey = document.getElementById('apiKey').value.trim();
  const userInput = document.getElementById('userInput').value.trim();
  const promptType = document.getElementById('promptType').value;
  const statusDiv = document.getElementById('status');
  const resultContainer = document.getElementById('resultContainer');
  const outputDiv = document.getElementById('output');
  const recTag = document.getElementById('aiRecommendation');

  statusDiv.className = "status";
  statusDiv.innerText = "";
  recTag.style.display = "none";

  if (!userInput) {
    statusDiv.className = "status error";
    statusDiv.innerText = "Ошибка: Введите ваш запрос!";
    return;
  }

  if (!apiKey) {
    statusDiv.className = "status warning";
    statusDiv.innerText = "Локальный режим: применен базовый структурный каркас.";
    outputDiv.innerText = localFallbackOptimize(userInput, promptType);
    resultContainer.style.display = "block";
    return;
  }

  document.getElementById('processBtn').disabled = true;
  statusDiv.innerText = "Инжиниринг и анализ структуры...";

  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${SYSTEM_INSTRUCTIONS[promptType]}\n\nСырой запрос пользователя:\n"${userInput}"` }] }]
      })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message || "Ошибка API");

    let rawResult = data.candidates[0].content.parts[0].text;

    if (promptType === 'auto') {
      if (rawResult.startsWith('[TYPE:PROMPT]')) {
        recTag.innerText = "📋 ИИ рекомендовал: Обычный оптимизированный промпт";
        recTag.style.display = "inline-block";
        rawResult = rawResult.replace('[TYPE:PROMPT]', '').trim();
      } else if (rawResult.startsWith('[TYPE:SKILL]')) {
        recTag.innerText = "⚙️ ИИ рекомендовал: Структурный Скилл (XML)";
        recTag.style.display = "inline-block";
        rawResult = rawResult.replace('[TYPE:SKILL]', '').trim();
      }
    }

    outputDiv.innerText = rawResult;
    statusDiv.className = "status success";
    statusDiv.innerText = "Готово! Промпт адаптирован для Claude.";
    resultContainer.style.display = "block";

  } catch (error) {
    console.error(error);
    statusDiv.className = "status warning";
    statusDiv.innerText = "Сбой API. Включен локальный режим шаблонов.";
    outputDiv.innerText = localFallbackOptimize(userInput, promptType);
    resultContainer.style.display = "block";
  } finally {
    document.getElementById('processBtn').disabled = false;
  }
});

document.getElementById('copyBtn').addEventListener('click', () => {
  const text = document.getElementById('output').innerText;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById('copyBtn');
    btn.innerText = "Скопировано!";
    setTimeout(() => btn.innerText = "Копировать в буфер", 1500);
  });
});
