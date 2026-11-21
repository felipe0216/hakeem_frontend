import type { Language } from '../i18n/I18nProvider';
import {
  findOAuthCard,
  parseActivity,
  type Activity,
  type OAuthCardContent,
  type StreamTracker,
} from './activities';
import { Emitter } from './Emitter';
import type { AgentListener, AgentTransport } from './types';

interface Subscription {
  unsubscribe(): void;
}

/** The slice of the botframework-directlinejs client this transport uses. */
export interface DirectLineConnection {
  connectionStatus$: { subscribe(next: (status: number) => void): Subscription };
  activity$: {
    subscribe(next: (activity: Activity) => void, error?: (error: unknown) => void): Subscription;
  };
  postActivity(activity: Record<string, unknown>): {
    subscribe(next: (id: string) => void, error: (error: unknown) => void): Subscription;
  };
  end(): void;
}

export interface DirectLineToken {
  token: string;
  /** ID the user's messages are sent under. */
  userId: string;
  /** Direct Line base URL; omitted to use the library default. */
  domain?: string;
}

export interface DirectLineDependencies {
  getToken(): Promise<DirectLineToken>;
  createConnection(token: DirectLineToken): Promise<DirectLineConnection>;
  /**
   * Silent sign-in. Given the agent's sign-in request, returns a token to hand
   * back, or null when the user has to sign in by hand.
   */
  exchangeToken?: (card: OAuthCardContent) => Promise<string | null>;
  language: Language;
  /** Ask the agent to run its greeting topic when the conversation opens. */
  greeting: boolean;
  /** How long to wait for the connection to come online. */
  connectTimeoutMs?: number;
}

// Values of ConnectionStatus in botframework-directlinejs.
const CONNECTING = 1;
const ONLINE = 2;
const EXPIRED_TOKEN = 3;
const FAILED_TO_CONNECT = 4;
const ENDED = 5;

/** Talks to the real Copilot Studio agent over Direct Line. */
export class DirectLineTransport implements AgentTransport {
  private emitter = new Emitter();
  private connection: DirectLineConnection | null = null;
  private subscriptions: Subscription[] = [];
  private streams: StreamTracker = new Map();
  private userId = '';
  private language: Language;
  private wasOnline = false;
  private ended = false;

  constructor(private readonly dependencies: DirectLineDependencies) {
    this.language = dependencies.language;
  }

  subscribe(listener: AgentListener): () => void {
    return this.emitter.subscribe(listener);
  }

  setLanguage(language: Language): void {
    this.language = language;
  }

  async connect(): Promise<void> {
    this.emitter.emit({ type: 'status', status: 'connecting' });
    const token = await this.dependencies.getToken();
    if (this.ended) return;
    this.userId = token.userId;
    const connection = await this.dependencies.createConnection(token);
    if (this.ended) {
      connection.end();
      return;
    }
    this.connection = connection;

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Timed out connecting to the agent.')),
        this.dependencies.connectTimeoutMs ?? 30_000,
      );
      const settle = (action: () => void) => {
        clearTimeout(timeout);
        action();
      };

      this.subscriptions.push(
        connection.connectionStatus$.subscribe((status) => {
          if (this.ended) return;
          switch (status) {
            case CONNECTING:
              this.emitter.emit({
                type: 'status',
                status: this.wasOnline ? 'reconnecting' : 'connecting',
              });
              break;
            case ONLINE:
              if (!this.wasOnline) {
                this.wasOnline = true;
                if (this.dependencies.greeting) this.sendGreetingEvent();
                settle(resolve);
              }
              this.emitter.emit({ type: 'status', status: 'connected' });
              break;
            case EXPIRED_TOKEN:
            case FAILED_TO_CONNECT:
              this.emitter.emit({ type: 'status', status: 'error' });
              settle(() => reject(new Error(`Direct Line connection failed (status ${status}).`)));
              break;
            case ENDED:
              this.emitter.emit({ type: 'status', status: 'ended' });
              settle(() => reject(new Error('The conversation ended before it started.')));
              break;
          }
        }),
        connection.activity$.subscribe(
          (activity) => this.onActivity(activity),
          (error) => {
            console.error('Direct Line activity stream failed', error);
            if (!this.ended) this.emitter.emit({ type: 'status', status: 'error' });
          },
        ),
      );
    });
  }

  send(text: string): Promise<void> {
    return this.post({
      type: 'message',
      text,
      textFormat: 'plain',
      locale: this.locale(),
    });
  }

  submitCard(data: unknown): Promise<void> {
    return this.post({ type: 'message', value: data, locale: this.locale() });
  }

  end(): void {
    if (this.ended) return;
    this.ended = true;
    for (const subscription of this.subscriptions) subscription.unsubscribe();
    this.subscriptions = [];
    try {
      this.connection?.end();
    } catch (error) {
      console.error('Closing the Direct Line connection failed', error);
    }
    this.connection = null;
    this.emitter.emit({ type: 'status', status: 'ended' });
    this.emitter.clear();
  }

  private locale(): string {
    return this.language === 'ar' ? 'ar-SA' : 'en-US';
  }

  private post(activity: Record<string, unknown>): Promise<void> {
    const connection = this.connection;
    if (!connection || this.ended || !this.wasOnline) {
      return Promise.reject(new Error('Not connected.'));
    }
    return new Promise((resolve, reject) => {
      connection
        .postActivity({ ...activity, from: { id: this.userId, role: 'user' } })
        .subscribe(
          (id) => {
            // The client reports a delivery it gave up on with the id "retry".
            if (id === 'retry') reject(new Error('The message was not delivered.'));
            else resolve();
          },
          (error) => reject(error instanceof Error ? error : new Error('Send failed.')),
        );
    });
  }

  private sendGreetingEvent(): void {
    this.post({ type: 'event', name: 'startConversation', locale: this.locale() }).catch(
      (error: unknown) => console.error('Could not start the greeting', error),
    );
  }

  private onActivity(activity: Activity): void {
    if (this.ended) return;
    const card = findOAuthCard(activity);
    if (card) void this.handleSignIn(card);
    for (const event of parseActivity(activity, this.userId, this.streams)) {
      this.emitter.emit(event);
    }
  }

  /** Answers the agent's sign-in request silently, or tells the UI to show a sign-in prompt. */
  private async handleSignIn(card: OAuthCardContent): Promise<void> {
    const fallback = () => {
      const url = card.buttons?.find((button) => typeof button.value === 'string')?.value;
      if (!this.ended) this.emitter.emit({ type: 'signin', url });
    };

    const resourceId = card.tokenExchangeResource?.id;
    if (!this.dependencies.exchangeToken || !resourceId) return fallback();

    try {
      const token = await this.dependencies.exchangeToken(card);
      if (!token) return fallback();
      await this.post({
        type: 'invoke',
        name: 'signin/tokenExchange',
        value: { id: resourceId, connectionName: card.connectionName, token },
      });
    } catch (error) {
      console.error('Silent sign-in failed', error);
      fallback();
    }
  }
}
