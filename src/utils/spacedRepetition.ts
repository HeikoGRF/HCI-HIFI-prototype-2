// SM-2 Spaced Repetition Algorithm
// Based on SuperMemo 2 algorithm

export type Difficulty = 'hard' | 'good' | 'easy';

interface ReviewResult {
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewDate: Date;
}

export function calculateNextReview(
  difficulty: Difficulty,
  currentEaseFactor: number = 2.5,
  currentInterval: number = 1,
  currentRepetitions: number = 0
): ReviewResult {
  let easeFactor = currentEaseFactor;
  let interval = currentInterval;
  let repetitions = currentRepetitions;

  // Adjust ease factor based on difficulty
  switch (difficulty) {
    case 'hard':
      easeFactor = Math.max(1.3, easeFactor - 0.2);
      repetitions = 0; // Reset repetitions for hard cards
      interval = 1; // Review again tomorrow
      break;
    case 'good':
      repetitions += 1;
      if (repetitions === 1) {
        interval = 1;
      } else if (repetitions === 2) {
        interval = 6;
      } else {
        interval = Math.round(interval * easeFactor);
      }
      break;
    case 'easy':
      easeFactor = Math.min(2.5, easeFactor + 0.15);
      repetitions += 1;
      if (repetitions === 1) {
        interval = 4;
      } else if (repetitions === 2) {
        interval = 10;
      } else {
        interval = Math.round(interval * easeFactor * 1.3);
      }
      break;
  }

  // Calculate next review date
  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + interval);

  return {
    easeFactor,
    interval,
    repetitions,
    nextReviewDate
  };
}

export function calculateXP(difficulty: Difficulty, isCorrect: boolean): number {
  if (!isCorrect) return 0;
  
  switch (difficulty) {
    case 'hard':
      return 5;
    case 'good':
      return 10;
    case 'easy':
      return 15;
    default:
      return 0;
  }
}