import { initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { environment } from '../../../environments/environment';
import { RequestGuard, guardedRead, guardedWrite } from './request-guard';

export const firebaseApp = initializeApp(environment.firebase);
export const auth = getAuth(firebaseApp);
export const firestore = getFirestore(firebaseApp);

export const firebaseAuthApi = {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
};
// Far above what a person needs in ten minutes, and low enough that a loop costs almost nothing.
const reads = new RequestGuard({ window: 600_000, requests: 300, documents: 10_000, key: 'game-record-hub-reads' });
// Separate, so too many reads never stop someone from saving their game. A short window, so it recovers quickly.
const writes = new RequestGuard({ window: 60_000, requests: 20, documents: 20, key: 'game-record-hub-writes' });

export const firebaseFirestoreApi = {
  addDoc: guardedWrite(writes, addDoc),
  collection,
  doc,
  getDoc: guardedRead(reads, getDoc),
  getDocs: guardedRead(reads, getDocs),
  limit,
  orderBy,
  query,
  runTransaction: guardedWrite(writes, runTransaction),
  serverTimestamp,
  setDoc: guardedWrite(writes, setDoc),
  updateDoc: guardedWrite(writes, updateDoc),
  where,
  writeBatch: ((...args) => {
    writes.start();
    return writeBatch(...args);
  }) as typeof writeBatch,
};
