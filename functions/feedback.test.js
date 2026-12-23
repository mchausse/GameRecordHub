'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');
const logger = require('firebase-functions/logger');
const { sendFeedback } = require('./index');
const { parseFeedback, feedbackEmail, createLimiter } = require('./feedback');

const valid = { type: 'bug', message: '  The total is wrong.  ', email: ' ada@example.com ', website: '' };
const request = (data, ip) => ({ data, rawRequest: { ip } });

test('accepts valid messages with or without a reply address', () => {
  assert.deepEqual(parseFeedback(valid), { type: 'bug', text: 'The total is wrong.', replyTo: 'ada@example.com', bot: false });
  assert.equal(parseFeedback({ ...valid, email: '' }).replyTo, '');
  assert.equal(parseFeedback({ ...valid, message: 'x'.repeat(4000) }).text.length, 4000);
  assert.equal(parseFeedback({ ...valid, website: 'https://spam.example' }).bot, true);
});

test('rejects malformed messages', () => {
  for (const data of [
    null, undefined, 'text', {}, { ...valid, type: 'toString' }, { ...valid, type: 1 }, { ...valid, message: ' ' },
    { ...valid, message: 'x'.repeat(4001) }, { ...valid, message: ['a'] }, { ...valid, email: undefined },
    ...['ada', 'ada@example', 'a@b.c\r\nBcc: x@y.z', 'a@b.co, c@d.co', '<a@b.co>', `${'a'.repeat(250)}@b.co`].map((email) => ({ ...valid, email })),
  ]) assert.equal(parseFeedback(data), null, JSON.stringify(data));
});

test('addresses the email to the owner and replies to the sender', () => {
  const email = feedbackEmail(parseFeedback(valid), 'owner@example.com');
  assert.equal(email.to, 'owner@example.com');
  assert.equal(email.from.address, 'owner@example.com');
  assert.equal(email.replyTo.address, 'ada@example.com');
  assert.equal(email.subject, 'GameRecordHub: Bug report');
  assert.match(email.text, /^The total is wrong\./);
  const anonymous = feedbackEmail(parseFeedback({ ...valid, email: '' }), 'owner@example.com');
  assert.equal('replyTo' in anonymous, false);
  assert.match(anonymous.text, /No reply address/);
});

test('limits each sender and the total until the window has passed', () => {
  const allow = createLimiter({ perSender: 2, total: 3, window: 100 });
  assert.deepEqual([allow('a', 0), allow('a', 1), allow('a', 2), allow('b', 3), allow('c', 4)], [true, true, false, true, false]);
  assert.equal(allow('a', 100), true);
});

test('emails valid feedback, hides failures and ignores bots', async (t) => {
  const previous = { ...process.env };
  process.env.FEEDBACK_EMAIL = 'owner@example.com';
  process.env.FEEDBACK_SMTP_PASSWORD = 'test-value';
  t.after(() => { process.env = previous; });
  const sendMail = t.mock.fn(async () => {});
  t.mock.method(nodemailer, 'createTransport', () => ({ sendMail }));
  const log = t.mock.method(logger, 'error', () => {});
  await assert.rejects(sendFeedback.run(request({}, '1')), (error) => error.code === 'invalid-argument');
  await sendFeedback.run(request({ ...valid, website: 'spam' }, '1'));
  assert.equal(sendMail.mock.callCount(), 0);
  await sendFeedback.run(request(valid, '1'));
  assert.equal(sendMail.mock.calls[0].arguments[0].to, 'owner@example.com');
  sendMail.mock.mockImplementation(async () => { throw new Error('bad login'); });
  await assert.rejects(sendFeedback.run(request(valid, '1')), (error) => error.code === 'unavailable' && !error.message.includes('login'));
  assert.equal(log.mock.callCount(), 1);
  sendMail.mock.mockImplementation(async () => {});
  for (let index = 0; index < 3; index++) await sendFeedback.run(request(valid, '1'));
  await assert.rejects(sendFeedback.run(request(valid, '1')), (error) => error.code === 'resource-exhausted');
  process.env.FEEDBACK_EMAIL = '';
  await assert.rejects(sendFeedback.run(request(valid, '2')), (error) => error.code === 'failed-precondition');
});
