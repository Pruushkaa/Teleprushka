import Peer, { type DataConnection } from 'peerjs';
import type {
  ActionAckResponse,
  ClientGameAction,
  OnlineRoomSnapshot,
  RoomJoinResponse,
} from 'C:/Users/PruushkaaPC/Documents/pixeltactics/src/types/multiplayer.ts';
import { P2PRoomManager, generateRoomCode } from './p2pRoomManager';

const PEER_PREFIX = 'pruushkaa-pt-v1-';
const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

type Listener = (...args: unknown[]) => void;

type GuestToHostMessage =
  | {
      kind: 'join';
      reqId: string;
      roomCode: string;
      playerName?: string;
      playerToken?: string;
    }
  | {
      kind: 'action';
      reqId: string;
      action: ClientGameAction;
    }
  | { kind: 'leave' };

type HostToGuestMessage =
  | { kind: 'ack'; reqId: string; res: RoomJoinResponse | ActionAckResponse }
  | { kind: 'state'; snapshot: OnlineRoomSnapshot }
  | { kind: 'host_left' };

function notifyParent(snapshot: OnlineRoomSnapshot | null): void {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PT_P2P_STATUS',
          roomCode: snapshot?.roomCode ?? null,
          roomStatus: snapshot?.roomStatus ?? 'idle',
          myRole: snapshot?.myRole ?? null,
          connectedPlayers: snapshot?.connectedPlayers ?? null,
        },
        '*',
      );
    }
  } catch {
    // ignore cross-frame errors
  }
}

function makeReqId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createP2PSocket() {
  const listeners = new Map<string, Set<Listener>>();
  const roomManager = new P2PRoomManager();

  let role: 'none' | 'host' | 'guest' = 'none';
  let peer: Peer | null = null;
  let guestConn: DataConnection | null = null;
  let hostConn: DataConnection | null = null;
  let activeRoomCode: string | null = null;
  let lastGuestSnapshot: OnlineRoomSnapshot | null = null;
  let disposed = false;

  const pendingAcks = new Map<
    string,
    { resolve: (res: unknown) => void; timer: number }
  >();

  const emitLocal = (event: string, ...args: unknown[]) => {
    const set = listeners.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(...args);
      } catch (err) {
        console.error('[PT-P2P listener error]', err);
      }
    }
  };

  const clearPendingAcks = (errorMsg: string) => {
    for (const [id, entry] of pendingAcks.entries()) {
      window.clearTimeout(entry.timer);
      entry.resolve({ ok: false, error: errorMsg });
      pendingAcks.delete(id);
    }
  };

  const cleanupSession = (notifyRemote: boolean) => {
    if (notifyRemote) {
      try {
        if (role === 'host' && guestConn?.open) {
          guestConn.send({ kind: 'host_left' } satisfies HostToGuestMessage);
        } else if (role === 'guest' && hostConn?.open) {
          hostConn.send({ kind: 'leave' } satisfies GuestToHostMessage);
        }
      } catch {
        // ignore send errors on teardown
      }
    }

    clearPendingAcks('Соединение P2P закрыто.');

    try {
      guestConn?.close();
    } catch {
      // ignore
    }
    try {
      hostConn?.close();
    } catch {
      // ignore
    }
    try {
      peer?.destroy();
    } catch {
      // ignore
    }

    guestConn = null;
    hostConn = null;
    peer = null;
    role = 'none';
    activeRoomCode = null;
    lastGuestSnapshot = null;
    roomManager.clear();
  };

  const broadcastSnapshots = (roomCode: string) => {
    const hostSnapshot = roomManager.getSnapshotFor(roomCode, 'p1');
    if (hostSnapshot) {
      emitLocal('room:state', hostSnapshot);
      notifyParent(hostSnapshot);
    }

    if (guestConn?.open) {
      const guestSnapshot = roomManager.getSnapshotFor(roomCode, 'p2');
      if (guestSnapshot) {
        try {
          guestConn.send({
            kind: 'state',
            snapshot: guestSnapshot,
          } satisfies HostToGuestMessage);
        } catch {
          // ignore send errors
        }
      }
    }
  };

  const handleGuestConnection = (conn: DataConnection) => {
    const connId = conn.peer;

    conn.on('data', (raw: unknown) => {
      if (role !== 'host' || !activeRoomCode) return;
      const msg = raw as GuestToHostMessage | null;
      if (!msg || typeof msg !== 'object') return;

      if (msg.kind === 'join') {
        const res = roomManager.joinRoom(
          msg.roomCode,
          msg.playerName,
          msg.playerToken,
          connId,
        );

        if (res.ok && res.myRole === 'p2') {
          if (guestConn && guestConn !== conn) {
            try {
              guestConn.close();
            } catch {
              // ignore
            }
          }
          guestConn = conn;
        }

        try {
          conn.send({ kind: 'ack', reqId: msg.reqId, res } satisfies HostToGuestMessage);
        } catch {
          // ignore
        }

        if (res.ok && res.roomCode) {
          broadcastSnapshots(res.roomCode);
        }
        return;
      }

      if (msg.kind === 'action') {
        if (guestConn !== conn) {
          try {
            conn.send({
              kind: 'ack',
              reqId: msg.reqId,
              res: { ok: false, error: 'Вы не подключены к этой комнате.' },
            } satisfies HostToGuestMessage);
          } catch {
            // ignore
          }
          return;
        }

        const res = roomManager.applyAction(activeRoomCode, 'p2', msg.action);
        try {
          conn.send({ kind: 'ack', reqId: msg.reqId, res } satisfies HostToGuestMessage);
        } catch {
          // ignore
        }
        if (res.ok) {
          broadcastSnapshots(activeRoomCode);
        }
        return;
      }

      if (msg.kind === 'leave') {
        roomManager.detachSocket(connId);
        if (guestConn === conn) {
          guestConn = null;
        }
        broadcastSnapshots(activeRoomCode);
        try {
          conn.close();
        } catch {
          // ignore
        }
      }
    });

    const onDisconnect = () => {
      if (role !== 'host' || !activeRoomCode) return;
      const detached = roomManager.detachSocket(connId);
      if (guestConn === conn) {
        guestConn = null;
      }
      if (detached) {
        broadcastSnapshots(detached.roomCode);
      }
    };

    conn.on('close', onDisconnect);
    conn.on('error', onDisconnect);
  };

  const createRoomViaP2P = (
    playerName: string | undefined,
    ack: (res: RoomJoinResponse) => void,
    attempt = 1,
  ) => {
    const code = generateRoomCode();
    let settled = false;

    const finishErr = (error: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanupSession(false);
      notifyParent(null);
      ack({ ok: false, error });
    };

    let hostPeer: Peer;
    try {
      hostPeer = new Peer(`${PEER_PREFIX}${code}`, {
        debug: 0,
        config: ICE_CONFIG,
      });
    } catch {
      finishErr('Не удалось инициализировать WebRTC/PeerJS.');
      return;
    }

    peer = hostPeer;
    role = 'host';
    activeRoomCode = code;

    const timer = window.setTimeout(() => {
      finishErr(
        'Тайм-аут подключения к сигнальному серверу PeerJS. Проверьте интернет и попробуйте снова.',
      );
    }, 12000);

    hostPeer.on('open', () => {
      if (settled || disposed) return;
      settled = true;
      window.clearTimeout(timer);

      const res = roomManager.createRoom(playerName, 'host', code);
      hostPeer.on('connection', handleGuestConnection);
      ack(res);
      if (res.snapshot) {
        emitLocal('room:state', res.snapshot);
        notifyParent(res.snapshot);
      }
    });

    hostPeer.on('error', (err: { type?: string; message?: string }) => {
      if (err?.type === 'unavailable-id' && attempt < 3 && !settled) {
        settled = true;
        window.clearTimeout(timer);
        try {
          hostPeer.destroy();
        } catch {
          // ignore
        }
        peer = null;
        createRoomViaP2P(playerName, ack, attempt + 1);
        return;
      }

      if (!settled) {
        finishErr(
          err?.type === 'network' || err?.type === 'server-error'
            ? 'Сигнальный сервер PeerJS временно недоступен. Попробуйте ещё раз.'
            : `Ошибка P2P-соединения (${err?.type ?? 'unknown'}).`,
        );
      }
    });
  };

  const joinRoomViaP2P = (
    payload: { roomCode?: string; playerName?: string; playerToken?: string },
    ack: (res: RoomJoinResponse) => void,
  ) => {
    const code = (payload?.roomCode ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4 || code.length > 6) {
      ack({ ok: false, error: 'Введите корректный код комнаты (4–6 символов).' });
      return;
    }

    cleanupSession(true);

    let settled = false;
    const finishAck = (res: RoomJoinResponse) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!res.ok) {
        cleanupSession(false);
        notifyParent(null);
      }
      ack(res);
    };

    let guestPeer: Peer;
    try {
      guestPeer = new Peer(undefined, {
        debug: 0,
        config: ICE_CONFIG,
      });
    } catch {
      finishAck({ ok: false, error: 'Не удалось инициализировать WebRTC/PeerJS.' });
      return;
    }

    peer = guestPeer;
    role = 'guest';
    activeRoomCode = code;

    const timer = window.setTimeout(() => {
      finishAck({
        ok: false,
        error: `Не удалось подключиться к комнате «${code}» за 15 сек. Проверьте код и что хост ещё в лобби.`,
      });
    }, 15000);

    const failGuestConnection = (errMsg: string) => {
      clearPendingAcks(errMsg);
      if (lastGuestSnapshot) {
        lastGuestSnapshot = {
          ...lastGuestSnapshot,
          connectedPlayers: {
            ...lastGuestSnapshot.connectedPlayers,
            p1: false,
          },
        };
        emitLocal('room:state', lastGuestSnapshot);
        notifyParent(lastGuestSnapshot);
      }
    };

    guestPeer.on('open', () => {
      if (settled || disposed) return;

      const conn = guestPeer.connect(`${PEER_PREFIX}${code}`, {
        reliable: true,
        serialization: 'json',
      });
      hostConn = conn;

      conn.on('open', () => {
        if (settled || disposed) return;
        const reqId = makeReqId();
        const ackTimer = window.setTimeout(() => {
          pendingAcks.delete(reqId);
          finishAck({
            ok: false,
            error: `Хост комнаты «${code}» не ответил вовремя.`,
          });
        }, 10000);

        pendingAcks.set(reqId, {
          timer: ackTimer,
          resolve: (res: unknown) => {
            const joinRes = res as RoomJoinResponse;
            if (joinRes.ok && joinRes.snapshot) {
              lastGuestSnapshot = joinRes.snapshot;
              notifyParent(joinRes.snapshot);
            }
            finishAck(joinRes);
          },
        });

        try {
          conn.send({
            kind: 'join',
            reqId,
            roomCode: code,
            playerName: payload?.playerName,
            playerToken: payload?.playerToken,
          } satisfies GuestToHostMessage);
        } catch {
          pendingAcks.delete(reqId);
          window.clearTimeout(ackTimer);
          finishAck({ ok: false, error: 'Не удалось отправить запрос на вход в комнату.' });
        }
      });

      conn.on('data', (raw: unknown) => {
        const msg = raw as HostToGuestMessage | null;
        if (!msg || typeof msg !== 'object') return;

        if (msg.kind === 'ack') {
          const entry = pendingAcks.get(msg.reqId);
          if (entry) {
            window.clearTimeout(entry.timer);
            pendingAcks.delete(msg.reqId);
            entry.resolve(msg.res);
          }
          return;
        }

        if (msg.kind === 'state') {
          lastGuestSnapshot = msg.snapshot;
          emitLocal('room:state', msg.snapshot);
          notifyParent(msg.snapshot);
          return;
        }

        if (msg.kind === 'host_left') {
          failGuestConnection('Хост закрыл комнату.');
        }
      });

      conn.on('close', () => {
        if (!settled) {
          finishAck({
            ok: false,
            error: `Соединение с комнатой «${code}» прервано.`,
          });
        } else {
          failGuestConnection('Соединение с хостом потеряно.');
        }
      });

      conn.on('error', () => {
        if (!settled) {
          finishAck({
            ok: false,
            error: `Ошибка WebRTC-соединения с комнатой «${code}».`,
          });
        } else {
          failGuestConnection('Ошибка связи с хостом.');
        }
      });
    });

    guestPeer.on('error', (err: { type?: string; message?: string }) => {
      if (!settled) {
        if (err?.type === 'peer-unavailable') {
          finishAck({
            ok: false,
            error: `Комната «${code}» не найдена. Проверьте код или убедитесь, что хост открыл комнату.`,
          });
        } else if (err?.type === 'network' || err?.type === 'server-error') {
          finishAck({
            ok: false,
            error: 'Сигнальный сервер PeerJS временно недоступен. Попробуйте ещё раз.',
          });
        } else {
          finishAck({
            ok: false,
            error: `Ошибка P2P-соединения (${err?.type ?? 'unknown'}).`,
          });
        }
      }
    });
  };

  // Announce immediate readiness so the lobby enables Create/Join buttons
  window.setTimeout(() => {
    if (!disposed) emitLocal('connect');
  }, 0);

  return {
    on(event: string, listener: Listener) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(listener);
    },

    off(event: string, listener?: Listener) {
      if (!listener) {
        listeners.delete(event);
        return;
      }
      listeners.get(event)?.delete(listener);
    },

    emit(event: string, payload?: unknown, maybeAck?: unknown) {
      const ack =
        typeof payload === 'function'
          ? (payload as (res: unknown) => void)
          : typeof maybeAck === 'function'
            ? (maybeAck as (res: unknown) => void)
            : () => undefined;

      if (event === 'room:create') {
        cleanupSession(true);
        const data = (payload && typeof payload === 'object' ? payload : {}) as {
          playerName?: string;
        };
        createRoomViaP2P(data.playerName, ack as (res: RoomJoinResponse) => void);
        return;
      }

      if (event === 'room:join') {
        const data = (payload && typeof payload === 'object' ? payload : {}) as {
          roomCode?: string;
          playerName?: string;
          playerToken?: string;
        };
        joinRoomViaP2P(data, ack as (res: RoomJoinResponse) => void);
        return;
      }

      if (event === 'game:action') {
        const data = (payload && typeof payload === 'object' ? payload : {}) as {
          action?: ClientGameAction;
        };
        if (!data.action) {
          ack({ ok: false, error: 'Некорректное действие.' });
          return;
        }

        if (role === 'host' && activeRoomCode) {
          const res = roomManager.applyAction(activeRoomCode, 'p1', data.action);
          ack(res);
          if (res.ok) {
            broadcastSnapshots(activeRoomCode);
          }
          return;
        }

        if (role === 'guest' && hostConn?.open) {
          const reqId = makeReqId();
          const timer = window.setTimeout(() => {
            pendingAcks.delete(reqId);
            ack({ ok: false, error: 'Хост не ответил на действие вовремя.' });
          }, 10000);

          pendingAcks.set(reqId, {
            timer,
            resolve: (res: unknown) => ack(res),
          });

          try {
            hostConn.send({
              kind: 'action',
              reqId,
              action: data.action,
            } satisfies GuestToHostMessage);
          } catch {
            pendingAcks.delete(reqId);
            window.clearTimeout(timer);
            ack({ ok: false, error: 'Не удалось отправить действие хосту.' });
          }
          return;
        }

        ack({ ok: false, error: 'Вы не подключены к игровой комнате.' });
        return;
      }

      if (event === 'room:leave') {
        cleanupSession(true);
        notifyParent(null);
      }
    },

    disconnect() {
      disposed = true;
      cleanupSession(true);
      notifyParent(null);
      listeners.clear();
    },
  };
}

declare global {
  interface Window {
    __PT_CREATE_P2P_SOCKET__?: typeof createP2PSocket;
  }
}

window.__PT_CREATE_P2P_SOCKET__ = createP2PSocket;
