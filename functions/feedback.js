'use strict';

const TYPES = { idea: 'Idea', bug: 'Bug report', question: 'Question' };
const MAX_MESSAGE = 4000;
const HOUR = 3_600_000;

/** Returns the clean message, or null when the data did not come from a valid form. */
function parseFeedback(data) {
  if (typeof data !== 'object' || data === null) return null;
  const { type, message, email, website } = data;
  if (typeof type !== 'string' || !Object.hasOwn(TYPES, type) || typeof message !== 'string' || typeof email !== 'string') return null;
  const text = message.trim();
  const replyTo = email.trim();
  if (!text || text.length > MAX_MESSAGE || replyTo.length > 254) return null;
  if (replyTo && !/^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(replyTo)) return null;
  // People never see the website field, so only a bot fills it in.
  return { type, text, replyTo, bot: typeof website === 'string' && website !== '' };
}

function feedbackEmail({ type, text, replyTo }, address) {
  return {
    from: { name: 'GameRecordHub feedback', address },
    to: address,
    ...(replyTo ? { replyTo: { name: '', address: replyTo } } : {}),
    subject: `GameRecordHub: ${TYPES[type]}`,
    text: `${text}\n\n--\n${replyTo ? `Reply to: ${replyTo} (typed by the sender, not verified)` : 'No reply address was given.'}`,
  };
}

/**
 * Allows a few messages per sender and in total, to protect the inbox from floods.
 * Counts live in memory: the function runs as one instance, and a restart only resets them.
 */
function createLimiter({ perSender, total, window = HOUR }) {
  let entries = [];
  return (sender, now = Date.now()) => {
    entries = entries.filter(({ time }) => now - time < window);
    if (entries.length >= total || entries.filter((entry) => entry.sender === sender).length >= perSender) return false;
    entries.push({ sender, time: now });
    return true;
  };
}

module.exports = { parseFeedback, feedbackEmail, createLimiter };
