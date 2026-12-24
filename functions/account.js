'use strict';

/**
 * Deletes everything saved under a user, then their sign-in.
 * The sign-in goes last, so someone whose deletion failed halfway can still sign in and try again.
 */
async function deleteAccountData(uid, firestore, auth) {
  await firestore.recursiveDelete(firestore.collection('users').doc(uid));
  try {
    await auth.deleteUser(uid);
  } catch (error) {
    // An earlier attempt already deleted it.
    if (error?.code !== 'auth/user-not-found') throw error;
  }
}

module.exports = { deleteAccountData };
