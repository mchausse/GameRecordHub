'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const authAdmin = require('firebase-admin/auth');
const firestoreAdmin = require('firebase-admin/firestore');
const logger = require('firebase-functions/logger');
const { deleteAccount } = require('./index');

function mockAccount(t) {
  const steps = [];
  const recursiveDelete = t.mock.fn(async (reference) => { steps.push(`data ${reference}`); });
  const deleteUser = t.mock.fn(async (uid) => { steps.push(`sign-in ${uid}`); });
  t.mock.method(firestoreAdmin, 'getFirestore', () => ({
    collection: (name) => ({ doc: (id) => `${name}/${id}` }), recursiveDelete,
  }));
  t.mock.method(authAdmin, 'getAuth', () => ({ deleteUser }));
  const log = t.mock.method(logger, 'error', () => {});
  return { steps, recursiveDelete, deleteUser, log };
}

test('rejects guests without deleting anything', async (t) => {
  const { steps } = mockAccount(t);
  await assert.rejects(deleteAccount.run({ data: { uid: 'user-1' } }), (error) => error.code === 'unauthenticated');
  assert.deepEqual(steps, []);
});

test('deletes the data and then the sign-in of the caller only', async (t) => {
  const { steps } = mockAccount(t);
  await deleteAccount.run({ auth: { uid: 'user-1' }, data: { uid: 'user-2' } });
  assert.deepEqual(steps, ['data users/user-1', 'sign-in user-1']);
});

test('keeps the sign-in when the data could not be deleted, so the user can retry', async (t) => {
  const { recursiveDelete, deleteUser, log } = mockAccount(t);
  recursiveDelete.mock.mockImplementation(async () => { throw new Error('database detail'); });
  await assert.rejects(deleteAccount.run({ auth: { uid: 'user-1' } }),
    (error) => error.code === 'unavailable' && !error.message.includes('detail'));
  assert.equal(deleteUser.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 1);
});

test('accepts a sign-in that is already gone but reports other failures', async (t) => {
  const { deleteUser } = mockAccount(t);
  deleteUser.mock.mockImplementation(async () => { throw Object.assign(new Error('gone'), { code: 'auth/user-not-found' }); });
  await deleteAccount.run({ auth: { uid: 'user-1' } });
  deleteUser.mock.mockImplementation(async () => { throw Object.assign(new Error('denied'), { code: 'auth/insufficient-permission' }); });
  await assert.rejects(deleteAccount.run({ auth: { uid: 'user-1' } }), (error) => error.code === 'unavailable');
});
