import {
  createSimultaneousGameState,
  performAttack,
  performCastling,
  performClearCorpse,
  performDrawCard,
  performMoveHero,
  performPassTurn,
  performPlayOrder,
  performRecruitHero,
  performUseAbility,
  revealSimultaneousLeaders,
  sanitizeGameStateForViewer,
} from 'C:/Users/PruushkaaPC/Documents/pixeltactics/src/engine/gameEngine.ts';
import type { GameState, PlayerId } from 'C:/Users/PruushkaaPC/Documents/pixeltactics/src/types/game.ts';
import type {
  ActionAckResponse,
  ClientGameAction,
  OnlineRoomSnapshot,
  RoomJoinResponse,
  RoomStatus,
} from 'C:/Users/PruushkaaPC/Documents/pixeltactics/src/types/multiplayer.ts';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 5;

export interface P2PRoomRecord {
  roomCode: string;
  createdAt: number;
  updatedAt: number;
  roomStatus: RoomStatus;
  tokens: Record<PlayerId, string | null>;
  sockets: Record<PlayerId, string | null>;
  playerNames: Record<PlayerId, string>;
  secretLeaderChoices: Record<PlayerId, number | null>;
  state: GameState;
}

function sanitizePlayerName(raw: string | undefined, fallback: string): string {
  const trimmed = (raw ?? '').trim().slice(0, 20);
  return trimmed.length > 0 ? trimmed : fallback;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

export function generateRoomCode(): string {
  const bytes = randomBytes(ROOM_CODE_LENGTH);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

function generateToken(): string {
  const bytes = randomBytes(16);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export class P2PRoomManager {
  private rooms = new Map<string, P2PRoomRecord>();
  private socketIndex = new Map<string, { roomCode: string; role: PlayerId }>();

  public clear(): void {
    this.rooms.clear();
    this.socketIndex.clear();
  }

  public createRoom(
    rawHostName?: string,
    socketId?: string,
    fixedRoomCode?: string,
    rng: () => number = Math.random,
  ): RoomJoinResponse {
    if (socketId) {
      this.detachSocket(socketId);
    }

    const roomCode = (fixedRoomCode ?? generateRoomCode()).trim().toUpperCase();
    const p1Token = generateToken();
    const p1Name = sanitizePlayerName(rawHostName, 'Игрок 1');
    const now = Date.now();

    const room: P2PRoomRecord = {
      roomCode,
      createdAt: now,
      updatedAt: now,
      roomStatus: 'waiting_for_opponent',
      tokens: { p1: p1Token, p2: null },
      sockets: { p1: socketId ?? null, p2: null },
      playerNames: { p1: p1Name, p2: 'Ожидание...' },
      secretLeaderChoices: { p1: null, p2: null },
      state: createSimultaneousGameState(p1Name, 'Игрок 2', rng),
    };

    this.rooms.set(roomCode, room);
    if (socketId) {
      this.socketIndex.set(socketId, { roomCode, role: 'p1' });
    }

    return {
      ok: true,
      roomCode,
      myRole: 'p1',
      playerToken: p1Token,
      snapshot: this.getSnapshotFor(roomCode, 'p1')!,
    };
  }

  public joinRoom(
    rawCode: string,
    rawPlayerName?: string,
    playerToken?: string,
    socketId?: string,
  ): RoomJoinResponse {
    const roomCode = (rawCode ?? '').trim().toUpperCase();
    if (roomCode.length < 4 || roomCode.length > 6) {
      return { ok: false, error: 'Введите корректный код комнаты (4–6 символов).' };
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: `Комната «${roomCode}» не найдена.` };
    }

    if (socketId) {
      this.detachSocket(socketId);
    }

    // 1. Reconnect existing player by secret token
    if (playerToken) {
      for (const role of ['p1', 'p2'] as PlayerId[]) {
        if (room.tokens[role] && room.tokens[role] === playerToken) {
          if (socketId) {
            room.sockets[role] = socketId;
            this.socketIndex.set(socketId, { roomCode, role });
          }
          room.updatedAt = Date.now();
          return {
            ok: true,
            roomCode,
            myRole: role,
            playerToken,
            snapshot: this.getSnapshotFor(roomCode, role)!,
          };
        }
      }
    }

    // 2. Claim Player 2 seat if available
    if (room.tokens.p2 === null) {
      const p2Token = generateToken();
      const p2Name = sanitizePlayerName(rawPlayerName, 'Игрок 2');
      room.tokens.p2 = p2Token;
      room.playerNames.p2 = p2Name;
      room.state.players.p2.name = p2Name;
      room.roomStatus = 'in_game';
      room.updatedAt = Date.now();

      if (socketId) {
        room.sockets.p2 = socketId;
        this.socketIndex.set(socketId, { roomCode, role: 'p2' });
      }

      return {
        ok: true,
        roomCode,
        myRole: 'p2',
        playerToken: p2Token,
        snapshot: this.getSnapshotFor(roomCode, 'p2')!,
      };
    }

    return {
      ok: false,
      error: 'Комната уже заполнена (2/2 игроков).',
    };
  }

  public detachSocket(socketId: string): { roomCode: string; role: PlayerId } | null {
    const bound = this.socketIndex.get(socketId);
    if (!bound) return null;
    this.socketIndex.delete(socketId);

    const room = this.rooms.get(bound.roomCode);
    if (room && room.sockets[bound.role] === socketId) {
      room.sockets[bound.role] = null;
      room.updatedAt = Date.now();
    }
    return bound;
  }

  public getRoom(roomCode: string): P2PRoomRecord | undefined {
    return this.rooms.get(roomCode.trim().toUpperCase());
  }

  public getSnapshotFor(roomCode: string, viewer: PlayerId): OnlineRoomSnapshot | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;

    return {
      roomCode: room.roomCode,
      myRole: viewer,
      roomStatus: room.roomStatus,
      connectedPlayers: {
        p1: Boolean(room.sockets.p1),
        p2: Boolean(room.sockets.p2),
      },
      playerNames: { ...room.playerNames },
      mySelectedLeaderIndex: room.secretLeaderChoices[viewer],
      state: sanitizeGameStateForViewer(room.state, viewer),
    };
  }

  public applyAction(
    roomCode: string,
    role: PlayerId,
    action: ClientGameAction,
    rng: () => number = Math.random,
  ): ActionAckResponse {
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: 'Комната не найдена.' };
    }
    if (room.roomStatus !== 'in_game') {
      return { ok: false, error: 'Дождитесь подключения второго игрока.' };
    }

    room.updatedAt = Date.now();

    // 1. Simultaneous secret leader selection
    if (action.type === 'SELECT_LEADER') {
      if (room.state.phase !== 'leader_select_simultaneous') {
        return { ok: false, error: 'Фаза выбора Лидера уже завершена.' };
      }
      if (room.secretLeaderChoices[role] !== null) {
        return { ok: false, error: 'Вы уже подтвердили своего Лидера.' };
      }
      const candidates = room.state.players[role].leaderCandidates;
      if (
        !Number.isInteger(action.candidateIndex) ||
        action.candidateIndex < 0 ||
        action.candidateIndex >= candidates.length
      ) {
        return { ok: false, error: 'Некорректный индекс карты Лидера.' };
      }

      room.secretLeaderChoices[role] = action.candidateIndex;
      const prevReady = room.state.leaderReady ?? { p1: false, p2: false };
      room.state = {
        ...room.state,
        leaderReady: {
          ...prevReady,
          [role]: true,
        },
      };

      if (
        room.secretLeaderChoices.p1 !== null &&
        room.secretLeaderChoices.p2 !== null
      ) {
        room.state = revealSimultaneousLeaders(
          room.state,
          room.secretLeaderChoices.p1,
          room.secretLeaderChoices.p2,
        );
      }

      return { ok: true };
    }

    // 2. Rematch after game_over
    if (action.type === 'REMATCH') {
      if (room.state.phase !== 'game_over') {
        return { ok: false, error: 'Реванш доступен только после завершения матча.' };
      }
      room.secretLeaderChoices = { p1: null, p2: null };
      room.state = createSimultaneousGameState(
        room.playerNames.p1,
        room.playerNames.p2,
        rng,
      );
      return { ok: true };
    }

    // 3. Authoritative active-turn gameplay actions
    if (room.state.phase !== 'playing') {
      return { ok: false, error: 'Партия сейчас не в фазе активного боя.' };
    }
    if (room.state.activePlayer !== role) {
      return { ok: false, error: 'Сейчас ход соперника!' };
    }

    const prev = room.state;
    let next = prev;

    switch (action.type) {
      case 'DRAW_CARD':
        next = performDrawCard(prev);
        break;

      case 'RECRUIT_HERO':
        if (action.pos.player !== role) {
          return { ok: false, error: 'Нанимать героев можно только в свой отряд.' };
        }
        next = performRecruitHero(prev, action.handIndex, action.pos);
        break;

      case 'ATTACK':
        if (action.attackerPos.player !== role) {
          return { ok: false, error: 'Атаковать можно только своими бойцами.' };
        }
        next = performAttack(prev, action.attackerPos, action.targetPos);
        break;

      case 'USE_ABILITY':
        if (action.casterPos.player !== role) {
          return { ok: false, error: 'Использовать умения можно только своими героями.' };
        }
        next = performUseAbility(prev, action.casterPos, action.targetPos, action.payload);
        break;

      case 'PLAY_ORDER':
        next = performPlayOrder(prev, action.handIndex, action.targetPos, action.payload);
        break;

      case 'CLEAR_CORPSE':
        if (action.corpsePos.player !== role) {
          return { ok: false, error: 'Убирать можно только тела в своём отряде.' };
        }
        next = performClearCorpse(prev, action.corpsePos);
        break;

      case 'MOVE_HERO':
        if (action.fromPos.player !== role || action.toPos.player !== role) {
          return { ok: false, error: 'Перемещать можно только своих героев внутри своего отряда.' };
        }
        next = performMoveHero(prev, action.fromPos, action.toPos);
        break;

      case 'CASTLING':
        if (action.posA.player !== role || action.posB.player !== role) {
          return { ok: false, error: 'Рокировка доступна только внутри своего отряда.' };
        }
        next = performCastling(prev, action.posA, action.posB);
        break;

      case 'PASS_TURN':
        next = performPassTurn(prev);
        break;
    }

    if (next === prev) {
      return { ok: false, error: 'Действие недопустимо по правилам игры.' };
    }

    room.state = next;
    return { ok: true };
  }
}
