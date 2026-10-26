/**
 * High-Performance WebSocket Streaming Client for AuraSign
 * Manages streaming connection, backpressure, and automatic reconnection.
 */

import { ServerUpdatePacket, ServerWelcomePacket } from '../types';

export type MessageHandler = (packet: ServerUpdatePacket) => void;
export type WelcomeHandler = (packet: ServerWelcomePacket) => void;
export type ConnectionStatusHandler = (connected: boolean) => void;

export class TranslationStreamClient {
  private ws: WebSocket | null = null;
  private url: string;
  private isConnected: boolean = false;
  private shouldReconnect: boolean = true;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 10;
  private reconnectTimer: number | null = null;
  private frameCounter: number = 0;

  private onMessageCallback: MessageHandler | null = null;
  private onWelcomeCallback: WelcomeHandler | null = null;
  private onStatusCallback: ConnectionStatusHandler | null = null;

  constructor(url: string = 'ws://localhost:8765') {
    this.url = url;
  }

  public connect(
    onMessage: MessageHandler,
    onWelcome?: WelcomeHandler,
    onStatus?: ConnectionStatusHandler
  ) {
    this.onMessageCallback = onMessage;
    if (onWelcome) this.onWelcomeCallback = onWelcome;
    if (onStatus) this.onStatusCallback = onStatus;
    this.shouldReconnect = true;
    this.initSocket();
  }

  private initSocket() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch (e) {
        // Ignore
      }
    }

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('[WS] Connected to translation server:', this.url);
        this.isConnected = true;
        this.reconnectAttempts = 0;
        if (this.onStatusCallback) this.onStatusCallback(true);
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'CONNECTION_ESTABLISHED') {
            if (this.onWelcomeCallback) this.onWelcomeCallback(data);
          } else if (data.type === 'RECOGNITION_UPDATE') {
            if (this.onMessageCallback) this.onMessageCallback(data);
          }
        } catch (err) {
          console.error('[WS] Failed to parse message:', err);
        }
      };

      this.ws.onerror = (err) => {
        console.warn('[WS] Socket error:', err);
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        if (this.onStatusCallback) this.onStatusCallback(false);
        if (this.shouldReconnect) {
          this.scheduleReconnect();
        }
      };
    } catch (err) {
      console.error('[WS] Initialization error:', err);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn('[WS] Max reconnect attempts reached');
      return;
    }

    const delay = Math.min(5000, 1000 * Math.pow(1.5, this.reconnectAttempts));
    this.reconnectAttempts++;
    console.log(`[WS] Reconnecting in ${Math.round(delay)}ms (Attempt ${this.reconnectAttempts})`);

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.initSocket();
    }, delay);
  }

  public sendFrame(base64Image: string): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }

    this.frameCounter++;
    const packet = {
      type: 'FRAME',
      frame_id: this.frameCounter,
      client_timestamp: Date.now() / 1000.0,
      image: base64Image
    };

    try {
      this.ws.send(JSON.stringify(packet));
      return true;
    } catch (err) {
      console.error('[WS] Send error:', err);
      return false;
    }
  }

  public resetSession() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'RESET' }));
    }
  }

  public disconnect() {
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch (e) {
        // Ignore
      }
      this.ws = null;
    }
    this.isConnected = false;
    if (this.onStatusCallback) this.onStatusCallback(false);
  }

  public getConnected(): boolean {
    return this.isConnected;
  }
}
