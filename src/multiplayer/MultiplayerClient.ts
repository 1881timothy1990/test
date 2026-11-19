import type { OnlineOrderPayload } from '../game/GameEngine';
import type { ChatMessagePayload, FactionCode, RoomSummary } from './roomProtocol';

export interface MultiplayerEvents {
  onWelcome?: (clientId: string, rooms: RoomSummary[]) => void;
  onRoomList?: (rooms: RoomSummary[]) => void;
  onRoomJoined?: (room: RoomSummary, assignedFaction: FactionCode) => void;
  onRoomState?: (room: RoomSummary) => void;
  onRoomLeft?: (reason?: string) => void;
  onMatchStart?: (room: RoomSummary, scenarioId: string) => void;
  onRemoteOrder?: (order: OnlineOrderPayload) => void;
  onChat?: (message: ChatMessagePayload) => void;
  onError?: (message: string) => void;
  onConnectionChange?: (connected: boolean) => void;
  onPingUpdate?: (pingMs: number) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private pingIntervalId: number | null = null;
  public clientId: string | null = null;
  public currentRoom: RoomSummary | null = null;
  public latencyMs: number | null = null;
  public events: MultiplayerEvents = {};

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/multiplayer`);
    this.ws = ws;

    ws.onopen = () => {
      this.events.onConnectionChange?.(true);
      if (this.pingIntervalId !== null) {
        window.clearInterval(this.pingIntervalId);
      }
      this.send({ type: 'ping', ts: Date.now() });
      this.pingIntervalId = window.setInterval(() => {
        this.send({ type: 'ping', ts: Date.now() });
      }, 10000);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        switch (data.type) {
          case 'welcome':
            this.clientId = data.clientId;
            this.events.onWelcome?.(data.clientId, data.rooms || []);
            break;
          case 'pong':
            if (typeof data.ts === 'number') {
              const rtt = Math.max(1, Math.round(Date.now() - data.ts));
              this.latencyMs = rtt;
              this.events.onPingUpdate?.(rtt);
            }
            break;
          case 'room_list':
            this.events.onRoomList?.(data.rooms || []);
            break;
          case 'room_joined':
            this.currentRoom = data.room;
            this.events.onRoomJoined?.(data.room, data.assignedFaction);
            break;
          case 'room_state':
            this.currentRoom = data.room;
            this.events.onRoomState?.(data.room);
            break;
          case 'room_left':
            this.currentRoom = null;
            this.events.onRoomLeft?.(typeof data.reason === 'string' ? data.reason : undefined);
            break;
          case 'match_start':
            this.currentRoom = data.room;
            this.events.onMatchStart?.(data.room, data.scenarioId);
            break;
          case 'remote_order':
            if (data.order) {
              this.events.onRemoteOrder?.(data.order as OnlineOrderPayload);
            }
            break;
          case 'chat':
            if (data.message) {
              this.events.onChat?.(data.message as ChatMessagePayload);
            }
            break;
          case 'error':
            this.events.onError?.(data.message || 'Multiplayer error');
            break;
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (this.pingIntervalId !== null) {
        window.clearInterval(this.pingIntervalId);
        this.pingIntervalId = null;
      }
      this.latencyMs = null;
      this.events.onConnectionChange?.(false);
    };
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public refreshRooms(): void {
    this.send({ type: 'list_rooms' });
  }

  public createRoom(params: {
    callsign: string;
    faction: FactionCode;
    scenarioId: string;
    uid?: string | null;
    idToken?: string | null;
    avatarId?: string | null;
    visibility?: 'public' | 'private';
  }): void {
    this.send({ type: 'create_room', ...params });
  }

  public joinRoom(params: {
    roomCode: string;
    callsign: string;
    uid?: string | null;
    idToken?: string | null;
    avatarId?: string | null;
  }): void {
    this.send({ type: 'join_room', ...params });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  public toggleReady(): void {
    this.send({ type: 'toggle_ready' });
  }

  public kickPlayer(targetClientId: string): void {
    this.send({ type: 'kick_player', targetClientId });
  }

  public updateRoomConfig(updates: {
    scenarioId?: string;
    hostFaction?: FactionCode;
    visibility?: 'public' | 'private';
  }): void {
    this.send({ type: 'update_room_config', ...updates });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public sendChat(text: string): void {
    this.send({ type: 'chat', text });
  }

  public sendOrder(order: OnlineOrderPayload): void {
    this.send({ type: 'order', order });
  }

  public disconnect(): void {
    if (this.pingIntervalId !== null) {
      window.clearInterval(this.pingIntervalId);
      this.pingIntervalId = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.currentRoom = null;
  }
}

export const multiplayerClient = new MultiplayerClient();
