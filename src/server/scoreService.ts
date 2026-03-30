import type { Socket } from 'socket.io';
import { getTopScores, saveScore } from '../bdd/db';
import type { PlayerData } from './types';

export interface ScoreService {
  savePlayerScore(roomId: string, player: PlayerData): void;
  emitLeaderboard(socket: Socket): void;
}

export function createScoreService(): ScoreService {
  function savePlayerScore(roomId: string, player: PlayerData): void {
    if (player.scoreSaved) return;
    player.scoreSaved = true;

    try {
      saveScore({
        username: player.username,
        score: player.score,
        roomId,
      });
    } catch (error) {
      player.scoreSaved = false;
      console.error(`[db] unable to save score for ${player.username}`, error);
    }
  }

  function emitLeaderboard(socket: Socket): void {
    try {
      socket.emit('leaderboard:top', getTopScores(10));
    } catch (error) {
      console.error('[db] unable to fetch leaderboard', error);
      socket.emit('leaderboard:top', []);
    }
  }

  return {
    savePlayerScore,
    emitLeaderboard,
  };
}
