import type { UUID, ISODateTime, PhoneNumberString } from './common';
import type { MessageReferral, MessageStatus } from './messages';

/**
 * The base shape every webhook event shares.
 */
export interface WassistEventBase<TEvent extends string = string> {
  /** The event name (e.g. `"message.received"`). */
  event: TEvent;
  /** Server-side timestamp the event was emitted (ISO-8601 UTC). */
  timestamp: ISODateTime;
}

/** The contact on the conversation the event belongs to. */
export interface WassistEventContact {
  id: UUID;
  name: string | null;
  /** Digits only, no `+`. */
  phoneNumber: PhoneNumberString;
}

/** Fields every conversation-scoped event carries. */
export interface ConversationEventEnvelope {
  conversationId: UUID;
  /** Your WhatsApp number on the conversation. Digits only, no `+`. */
  whatsappNumber: PhoneNumberString;
  contact: WassistEventContact | null;
  /** The conversation's most recent Click-to-WhatsApp ad referral, if any. */
  latestReferral?: MessageReferral | null;
  /** The conversation's effective routing mode. */
  routing?: 'agent' | 'webhook' | 'support' | null;
  /** Present when `routing` is `"webhook"`: the webhook the conversation is routed to. */
  webhookId?: UUID;
  /** @deprecated Never sent. Use {@link ConversationEventEnvelope.whatsappNumber}. */
  phoneNumber?: PhoneNumberString;
  /** @deprecated Never sent. Use `contact.phoneNumber`. */
  from?: PhoneNumberString;
}

// =============================================================================
// message.received
// =============================================================================

export interface MessageReceivedMedia {
  /** Pre-signed URL, valid for one hour from when the message arrived. No API key needed. */
  url: string;
  mimeType: string;
  /** The original filename, for documents; `null` otherwise. */
  filename: string | null;
  /**
   * Audio only: the Whisper transcript, `"[unintelligible audio]"` when
   * nothing could be heard, or `null` if transcription failed.
   */
  transcription?: string | null;
  /** Audio only: `true` for a recorded voice note, `false` for an uploaded audio file. */
  voice?: boolean;
}

export interface MessageReceivedMessage {
  id: UUID;
  /** @deprecated Never sent. */
  waId?: string;
  /** Text, caption, or audio transcription. */
  body: string | null;
  media: MessageReceivedMedia[];
  buttons: { type: 'url' | 'quick_reply'; text: string; url?: string; quickReplyId?: string }[];
  /** Click-to-WhatsApp ad referral, when the customer messaged from an ad. */
  referral?: MessageReferral | null;
  /** The Wassist ID of the message this one quotes, if any. */
  replyTo: UUID | null;
}

export interface MessageReceivedEvent
  extends WassistEventBase<'message.received'>,
    ConversationEventEnvelope {
  message: MessageReceivedMessage;
}

// =============================================================================
// subscription.activated / subscription.revoked
// =============================================================================

export interface SubscriptionActivatedEvent
  extends WassistEventBase<'subscription.activated'>,
    ConversationEventEnvelope {
  webhookId: UUID;
  message: null;
}

export interface SubscriptionRevokedEvent
  extends WassistEventBase<'subscription.revoked'>,
    ConversationEventEnvelope {
  message: null;
}

// =============================================================================
// subscription.message.received
// =============================================================================

/**
 * Fired when an inbound user message lands on a conversation whose
 * routing has been switched to `webhook` (either at the number level via
 * `phoneNumbers.subscribe` or at the conversation level via
 * `conversations.subscribe`). The agent pipeline is skipped — delivery
 * goes **only** to the assigned webhook, with no fan-out.
 *
 * The envelope is identical to {@link MessageReceivedEvent} with
 * {@link routing} always `"webhook"` and {@link webhookId} always set.
 *
 * @see https://docs.wassist.app/guides/webhooks/routing
 */
export interface SubscriptionMessageReceivedEvent
  extends WassistEventBase<'subscription.message.received'>,
    ConversationEventEnvelope {
  message: MessageReceivedMessage;
  /** Always `"webhook"` for this event — included for symmetry with the lifecycle events. */
  routing: 'webhook';
  /** The webhook the conversation is subscribed to. */
  webhookId: UUID;
}

// =============================================================================
// message.status.updated
// =============================================================================

export interface MessageStatusFailure {
  /** Meta's error code, e.g. `131047`. */
  code: number | null;
  reason: string | null;
}

/**
 * Fired once per status change of a message you sent. Duplicate and
 * out-of-order callbacks from WhatsApp are dropped, so deduplicate on
 * `message.id` plus `message.status`.
 */
export interface MessageStatusUpdatedEvent
  extends WassistEventBase<'message.status.updated'>,
    ConversationEventEnvelope {
  message: {
    id: UUID;
    status: MessageStatus;
    /** When WhatsApp reported the status. */
    statusAt: ISODateTime | null;
    /** Only present when `status` is `"failed"`. */
    failure?: MessageStatusFailure;
  };
}

// =============================================================================
// message.reaction.updated
// =============================================================================

/** Fired when the customer adds, changes, or removes a reaction. */
export interface MessageReactionUpdatedEvent
  extends WassistEventBase<'message.reaction.updated'>,
    ConversationEventEnvelope {
  message: null;
  reaction: {
    /** The Wassist ID of the message reacted to. */
    messageId: UUID;
    /** `null` when the reaction was removed. */
    emoji: string | null;
    reactedAt: ISODateTime;
  };
}

// =============================================================================
// test.ping
// =============================================================================

export interface TestPingEvent extends WassistEventBase<'test.ping'> {
  /** Stub payload — used by the dashboard "Send test event" button. */
  message: string;
}

// =============================================================================
// Union
// =============================================================================

/**
 * Discriminated union of every documented Wassist webhook event. Designed
 * for clean narrowing in a `switch (event.event)`:
 *
 * ```ts
 * switch (event.event) {
 *   case 'message.received':              event.message.body;     // typed
 *   case 'subscription.activated':        event.webhookId;        // typed
 *   case 'subscription.message.received': event.webhookId;        // typed
 *   case 'message.status.updated':        event.message.status;   // typed
 * }
 * ```
 *
 * For forward-compatibility with new event types Wassist may ship before
 * you upgrade the SDK, see {@link UnrecognizedWassistEvent}.
 */
export type WassistEvent =
  | MessageReceivedEvent
  | SubscriptionActivatedEvent
  | SubscriptionMessageReceivedEvent
  | SubscriptionRevokedEvent
  | MessageStatusUpdatedEvent
  | MessageReactionUpdatedEvent
  | TestPingEvent;

/**
 * Catch-all shape for events whose name {@link WassistEvent} doesn't yet
 * know about. `constructEvent` never throws on an unrecognized event name
 * at runtime — cast to this type when you need to inspect a future event:
 *
 * ```ts
 * const event = Wassist.webhooks.constructEvent(...);
 * if ((event.event as string).startsWith('beta.')) {
 *   const unknown = event as UnrecognizedWassistEvent;
 *   console.log(unknown.event, unknown.timestamp);
 * }
 * ```
 */
export type UnrecognizedWassistEvent = WassistEventBase<string> &
  Record<string, unknown>;
