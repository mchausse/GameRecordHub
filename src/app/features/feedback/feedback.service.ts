import { Injectable } from '@angular/core';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp } from '../../core/firebase/firebase';

export type FeedbackType = 'question' | 'idea' | 'bug';

export interface Feedback {
  type: FeedbackType;
  message: string;
  email: string;
  /** Hidden from people. A bot that fills it in is ignored. */
  website: string;
}

export const feedbackApi = { getFunctions, httpsCallable };

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  async send(feedback: Feedback): Promise<void> {
    await feedbackApi.httpsCallable<Feedback, void>(feedbackApi.getFunctions(firebaseApp, 'us-central1'), 'sendFeedback')(feedback);
  }
}
