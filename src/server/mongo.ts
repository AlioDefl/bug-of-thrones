import type { Collection, Db } from 'mongodb';
import { MongoClient } from 'mongodb';

const MONGO_URI = (process.env.MONGO_URI ?? '').trim();
const MONGO_CONNECT_RETRIES = Number(process.env.MONGO_CONNECT_RETRIES ?? 20);
const MONGO_RETRY_DELAY_MS = Number(process.env.MONGO_RETRY_DELAY_MS ?? 1000);
const MONGO_SCORES_COLLECTION = (process.env.MONGO_SCORES_COLLECTION ?? 'scores').trim() || 'scores';

interface ScoreDocument {
  username: string;
  score: number;
  roomId: string;
  finishedAt: Date;
}

export interface LeaderboardEntry {
  username: string;
  score: number;
  roomId: string;
  finishedAt: number;
}

let mongoDb: Db | null = null;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getScoresCollection(): Collection<ScoreDocument> | null {
  if (!mongoDb) return null;
  return mongoDb.collection<ScoreDocument>(MONGO_SCORES_COLLECTION);
}

export async function connectMongo(): Promise<void> {
  if (!MONGO_URI) {
    console.log('[mongo] MONGO_URI not set, skipping MongoDB connection.');
    return;
  }

  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MONGO_CONNECT_RETRIES; attempt += 1) {
    const client = new MongoClient(MONGO_URI, {
      serverSelectionTimeoutMS: 5_000,
    });

    try {
      await client.connect();
      mongoDb = client.db();
      await mongoDb.command({ ping: 1 });
      console.log(`[mongo] connected on attempt ${attempt}.`);
      return;
    } catch (error) {
      lastError = error;
      mongoDb = null;
      await client.close().catch(() => {});
      if (attempt < MONGO_CONNECT_RETRIES) {
        console.warn(`[mongo] connection attempt ${attempt} failed, retrying...`);
        await wait(MONGO_RETRY_DELAY_MS);
      }
    }
  }

  throw lastError;
}

export async function saveScore(input: { username: string; score: number; roomId: string }): Promise<void> {
  const scoresCollection = getScoresCollection();
  if (!scoresCollection) {
    return;
  }

  const username = input.username.trim().slice(0, 32) || 'anonymous';
  const score = Number.isFinite(input.score) ? Math.max(0, Math.round(input.score)) : 0;
  const roomId = input.roomId.trim();

  await scoresCollection.insertOne({
    username,
    score,
    roomId,
    finishedAt: new Date(),
  });
}

export async function getTopScores(limit = 10): Promise<LeaderboardEntry[]> {
  const scoresCollection = getScoresCollection();
  if (!scoresCollection) {
    return [];
  }

  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.round(limit))) : 10;
  const docs = await scoresCollection
    .find(
      {},
      {
        projection: {
          username: 1,
          score: 1,
          roomId: 1,
          finishedAt: 1,
        },
      }
    )
    .sort({ score: -1, finishedAt: -1 })
    .limit(safeLimit)
    .toArray();

  return docs.map((doc) => ({
    username: doc.username,
    score: doc.score,
    roomId: doc.roomId,
    finishedAt: doc.finishedAt.getTime(),
  }));
}
