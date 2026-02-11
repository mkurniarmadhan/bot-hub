export const HELPER = {
  mentionUser: (id, name) => {
    return `<a href="tg://user?id=${id}">${name}</a>`;
  },

  isExpired: (req) => {
    return Date.now() > req.expiredAt;
  },
  isAdmin: async (ctx, groupId, userId) => {
    try {
      const member = await ctx.telegram.getChatMember(groupId, userId);
      return member.status === "administrator" || member.status === "creator";
    } catch (err) {
      console.log("isAdmin error:", err.description);
      return false;
    }
  },

  canAccess: async (telegram, id) => {
    try {
      await telegram.getChat(id);
      return true;
    } catch {
      return false;
    }
  },
  getUserLang: (ctx) => {
    return ctx.from?.language_code?.startsWith("en") ? "en" : "id";
  },
};
