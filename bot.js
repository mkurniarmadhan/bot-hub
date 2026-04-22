import { Markup, Telegraf } from "telegraf";

import { CONFIG } from "./env.js";
import { HELPER } from "./utils/utils.js";

const bot = new Telegraf(CONFIG.BOT_TOKEN);

// HUB ID dinamis
let hubId = CONFIG.HUB_ID ? Number(CONFIG.HUB_ID) : null;

// Daftar Provider
const PROVIDER = [
  {
    id: "event_informasi",
    category: "INFORMASI_EVENT",
    name: "Panitia Informasi Event",
    groupId: -1009999999999,
    questions: [
      { id: 1, text: "Apakah event ini gratis?", status: "open" },
      {
        id: 2,
        text: "Kapan tanggal dan jam pelaksanaan event?",
        status: "open",
      },
      { id: 3, text: "Di mana lokasi event diselenggarakan?", status: "open" },
      { id: 4, text: "Apakah event ini terbuka untuk umum?", status: "open" },
    ],
  },
  {
    id: "event_registrasi",
    category: "REGISTRASI",
    name: "Panitia Registrasi & Tiket",
    groupId: -1008888888888,
    questions: [
      { id: 1, text: "Bagaimana cara mendaftar event?", status: "open" },
      { id: 2, text: "Apakah pendaftaran masih dibuka?", status: "open" },
      {
        id: 3,
        text: "Saya belum menerima tiket, bagaimana solusinya?",
        status: "open",
      },
      { id: 4, text: "Apakah bisa daftar di tempat?", status: "open" },
    ],
  },
  {
    id: "event_teknis",
    category: "TEKNIS",
    name: "Panitia Teknis Event",
    groupId: -1007777777777,
    questions: [
      { id: 1, text: "Link Zoom tidak bisa diakses", status: "open" },
      { id: 2, text: "Suara atau video tidak jelas", status: "open" },
      { id: 3, text: "Bagaimana alur masuk lokasi acara?", status: "open" },
    ],
  },
  {
    id: "event_sertifikat",
    category: "SERTIFIKAT",
    name: "Panitia Sertifikat & Dokumentasi",
    groupId: -1006666666666,
    questions: [
      { id: 1, text: "Apakah peserta mendapatkan sertifikat?", status: "open" },
      { id: 2, text: "Kapan sertifikat dibagikan?", status: "open" },
      {
        id: 3,
        text: "Nama di sertifikat salah, bagaimana perbaikannya?",
        status: "open",
      },
    ],
  },
];

// Penyimpanan sementara request
const STORE = {
  REQUESTS: new Map(),
  COMMAND_LOCK: new Map(),
  NOTIFY_ONCE: new Map(),
};

const REQUEST_TIMEOUT = 3 * 60 * 1000; // 30 menit

// === COMMAND: Mendapatkan ID chat ===
bot.command("getid", async (ctx) => {
  const chatId = ctx.chat.id;
  const chatType = ctx.chat.type;
  const title = ctx.chat.title || "Private Chat";

  await ctx.reply(
    `📌 <b>Informasi Chat</b>\n\n` +
      `Nama/Judul: <b>${title}</b>\n` +
      `Tipe: <b>${chatType}</b>\n` +
      `Chat ID: <code>${chatId}</code>\n\n` +
      `Salin Chat ID di atas untuk digunakan sebagai groupId provider atau HUB.`,
    { parse_mode: "HTML" },
  );
});

// === COMMAND: Mengatur dan melihat HUB ===
bot.command("sethub", async (ctx) => {
  if (ctx.from.id !== CONFIG.OWNER_ID) {
    return ctx.reply("❌ Hanya owner bot yang dapat menggunakan command ini.");
  }

  const args = ctx.message.text.split(" ").slice(1);
  if (args.length !== 1 || isNaN(args[0])) {
    return ctx.reply(
      "❌ Penggunaan: /sethub <chat_id>\nContoh: /sethub -1001234567890",
    );
  }

  hubId = Number(args[0]);
  await ctx.reply(`✅ HUB berhasil diatur ke chat ID: <code>${hubId}</code>`, {
    parse_mode: "HTML",
  });
});

bot.command("gethub", async (ctx) => {
  if (hubId === null) {
    await ctx.reply(
      "ℹ️ Belum ada HUB yang diatur.\nGunakan /sethub untuk mengaturnya atau isi HUB_ID di env.js.",
    );
  } else {
    await ctx.reply(`📌 HUB saat ini: <code>${hubId}</code>`, {
      parse_mode: "HTML",
    });
  }
});

// === Command utama: /helpdesk ===
bot.command("helpdesk", async (ctx) => {
  const userId = ctx.from?.id;
  if (!userId) return;

  const key = `${userId}:helpdesk`;
  const isCallback = Boolean(ctx.callbackQuery);

  // Anti-spam
  if (STORE.COMMAND_LOCK.has(key)) {
    if (!STORE.NOTIFY_ONCE.has(key)) {
      STORE.NOTIFY_ONCE.set(key, true);
      if (isCallback) {
        await ctx.answerCbQuery("⏳ Sedang diproses", { show_alert: true });
      } else {
        const msg = await ctx.reply("⏳ Sedang diproses, mohon tunggu...");
        setTimeout(
          () =>
            ctx.telegram
              .deleteMessage(ctx.chat.id, msg.message_id)
              .catch(() => {}),
          2000,
        );
      }
    }
    return;
  }

  STORE.COMMAND_LOCK.set(key, true);
  setTimeout(() => {
    STORE.COMMAND_LOCK.delete(key);
    STORE.NOTIFY_ONCE.delete(key);
  }, 10_000);

  // Pembatasan akses HUB
  if (hubId && !ctx.callbackQuery && ctx.chat.id !== hubId) {
    const msg = await ctx.reply(
      "❌ Akses hanya diizinkan dari HUB yang telah ditentukan.",
    );
    setTimeout(
      () =>
        ctx.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}),
      2000,
    );
    STORE.COMMAND_LOCK.delete(key);
    return;
  }

  // Cek status provider
  const providers = [];
  for (const g of PROVIDER) {
    const active = await canAccessChat(ctx.telegram, g.groupId);
    providers.push({ ...g, active });
  }

  const buttons = providers.map((p) =>
    Markup.button.callback(
      p.active ? p.name : `⚠️ ${p.name} (Offline)`,
      p.active ? `ASK_${p.id}` : "INACTIVE",
    ),
  );

  const keyboard = Markup.inlineKeyboard(buttons, { columns: 2 });

  if (ctx.callbackQuery) {
    await ctx.answerCbQuery();
    await ctx.editMessageText("📌 Silakan pilih provider:", keyboard);
  } else {
    await ctx.reply("📌 Silakan pilih provider:", keyboard);
  }
});

// Pilih provider
bot.action(/^ASK_(.+)$/, async (ctx) => {
  const providerId = ctx.match[1];
  const provider = PROVIDER.find((p) => p.id === providerId);

  if (!provider) {
    return ctx.answerCbQuery("❌ Provider tidak ditemukan", {
      show_alert: true,
    });
  }

  const questions = provider.questions
    .filter((q) => q.status === "open")
    .map((q) => Markup.button.callback(q.text, `HELP_${providerId}_${q.id}`));

  // questions.push(Markup.button.callback("⬅️ Kembali ke Menu", "BACK_TO_MENU"));

  try {
    await ctx.editMessageText(
      `📌 Provider: <b>${provider.name}</b>\n\nSilakan pilih pertanyaan:`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard(questions, { columns: 1 }),
      },
    );
  } catch {
    await ctx.reply(
      `📌 Provider: <b>${provider.name}</b>\n\nSilakan pilih pertanyaan:`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard(questions, { columns: 1 }),
      },
    );
  }
});

// Kirim permintaan ke grup provider
bot.action(/^HELP_(.+)_(.+)$/, async (ctx) => {
  const [, providerId, questionId] = ctx.match;
  const provider = PROVIDER.find((p) => p.id === providerId);
  const question = provider?.questions.find((q) => q.id == questionId);

  if (!provider || !question) return;

  if (hasActiveRequest(ctx.from.id)) {
    return ctx.answerCbQuery(
      "⏳ Anda sudah memiliki permintaan aktif. Mohon tunggu jawaban terlebih dahulu.",
      { show_alert: true },
    );
  }

  const requestId = `${Date.now()}_${ctx.from.id}`;

  const sent = await ctx.telegram.sendMessage(
    provider.groupId,
    `❓ <b>PERTANYAAN BARU</b>\n\n` +
      `Pertanyaan: <b>${question.text}</b>\n` +
      `Status: <b>Menunggu Jawaban</b>\n` +
      `Diajukan oleh: ${HELPER.mentionUser(ctx.from.id, ctx.from.first_name || "User")}\n\n` +
      `<i>Admin dapat:</i>\n` +
      `<i>• Tekan tombol Ya/Tidak untuk jawaban cepat</i>\n` +
      `<i>• Balas pesan ini langsung untuk jawaban manual lengkap</i>`,
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        [
          Markup.button.callback("✅ Ya", `REPLY_YES_${requestId}`),
          Markup.button.callback("❌ Tidak", `REPLY_NO_${requestId}`),
        ],
      ]),
    },
  );

  const requestData = {
    id: requestId,
    question: question.text,
    status: "PENDING",
    answer: null, // Ya, Tidak, atau teks manual
    fromUserId: ctx.from.id,
    fromUserName: ctx.from.first_name || "User",
    storeGroupId: provider.groupId,
    storeMessageId: sent.message_id,
    targetGroupId: ctx.chat.id,
    timeoutRef: setTimeout(
      () => autoTimeoutRequest(requestId),
      REQUEST_TIMEOUT,
    ),
  };

  STORE.REQUESTS.set(requestId, requestData);

  await ctx.answerCbQuery("✅ Permintaan telah dikirim ke tim support.");
});

// Jawaban cepat Ya/Tidak dari admin
bot.action(/^REPLY_(YES|NO)_(.+)$/, async (ctx) => {
  const isAdmin = await HELPER.isAdmin(ctx, ctx.chat.id, ctx.from.id);
  if (!isAdmin) {
    return ctx.answerCbQuery("❌ Hanya admin grup yang dapat menjawab.", {
      show_alert: true,
    });
  }

  const [, decision, requestId] = ctx.match;
  const req = STORE.REQUESTS.get(requestId);

  if (!req || req.status !== "PENDING") {
    return ctx.answerCbQuery(
      "⏱ Permintaan sudah expired atau sudah diproses.",
      { show_alert: true },
    );
  }

  clearTimeout(req.timeoutRef);
  req.answer = decision === "YES" ? "Ya" : "Tidak";
  req.status = "SELESAI";

  await finalizeRequest(req);
  await ctx.answerCbQuery("✅ Jawaban cepat telah dikirim ke pengguna.");
});

// Handler untuk jawaban manual (admin reply langsung ke pesan request)
bot.on("text", async (ctx) => {
  if (!ctx.message.reply_to_message) return;

  const repliedMessageId = ctx.message.reply_to_message.message_id;

  // Cari request berdasarkan storeMessageId
  let req = null;
  for (const r of STORE.REQUESTS.values()) {
    if (r.storeMessageId === repliedMessageId && r.status === "PENDING") {
      req = r;
      break;
    }
  }

  if (!req) return;

  const isAdmin = await HELPER.isAdmin(ctx, ctx.chat.id, ctx.from.id);
  if (!isAdmin) {
    return ctx.reply("❌ Hanya admin yang dapat memberikan jawaban manual.", {
      reply_to_message_id: ctx.message.message_id,
    });
  }

  clearTimeout(req.timeoutRef);
  req.answer = ctx.message.text.trim();
  req.status = "SELESAI";

  await finalizeRequest(req);
});

// Fungsi untuk finalisasi request (update pesan grup + kirim ke user)
async function finalizeRequest(req) {
  const text = replyResultMessage(req);

  // Hapus tombol di grup provider
  await bot.telegram.editMessageText(
    req.storeGroupId,
    req.storeMessageId,
    undefined,
    text,
    {
      parse_mode: "HTML",
    },
  );

  // Kirim ke user
  await bot.telegram.sendMessage(req.targetGroupId, text, {
    parse_mode: "HTML",
  });

  STORE.REQUESTS.delete(req.id);
}

// Provider offline
bot.action("INACTIVE", (ctx) =>
  ctx.answerCbQuery(
    "⚠️ Provider sedang offline atau bot tidak memiliki akses ke grup tersebut.",
    { show_alert: true },
  ),
);

// Timeout otomatis
async function autoTimeoutRequest(requestId) {
  const req = STORE.REQUESTS.get(requestId);
  if (!req || req.status !== "PENDING") return;

  req.answer = "Tidak Dijawab (Timeout)";
  req.status = "TIMEOUT";

  await finalizeRequest(req);
}

// Fungsi pendukung
const canAccessChat = async (telegram, chatId) => {
  try {
    await telegram.getChat(chatId);
    return true;
  } catch {
    return false;
  }
};

function hasActiveRequest(userId) {
  return [...STORE.REQUESTS.values()].some(
    (r) => r.fromUserId === userId && r.status === "PENDING",
  );
}

// Pesan hasil akhir
function replyResultMessage(req) {
  return (
    `📌 <b>PERMINTAAN ${req.status}</b>\n\n` +
    `Pertanyaan: <b>${req.question}</b>\n` +
    (req.answer ? `Jawaban: <b>${req.answer}</b>\n\n` : "") +
    `Diajukan oleh: ${HELPER.mentionUser(req.fromUserId, req.fromUserName)}`
  );
}

bot.launch();

console.log("Bot Helpdesk berjalan...");
