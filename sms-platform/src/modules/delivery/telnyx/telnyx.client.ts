import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, isAxiosError } from 'axios';
import { createPublicKey, verify as edVerify } from 'crypto';
import {
  TelnyxSendRequest,
  TelnyxSendResponse,
} from './telnyx.types';

/** A normalised provider error surfaced to the delivery processor. */
export class TelnyxApiError extends Error {
  constructor(
    message: string,
    readonly statusCode: number | null,
    readonly errorCode: string | null,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'TelnyxApiError';
  }
}

/**
 * Thin, transparent adapter over the Telnyx Messaging API. All HTTP details and
 * error classification live here so the rest of the platform is provider-agnostic
 * and a different SMS provider could be dropped in behind the same surface.
 */
@Injectable()
export class TelnyxClient {
  private readonly logger = new Logger(TelnyxClient.name);
  private readonly http: AxiosInstance;
  private readonly publicKey: string;

  constructor(private readonly config: ConfigService) {
    this.http = axios.create({
      baseURL: this.config.get<string>('telnyx.baseUrl'),
      timeout: 15_000,
      headers: {
        Authorization: `Bearer ${this.config.get<string>('telnyx.apiKey')}`,
        'Content-Type': 'application/json',
      },
    });
    this.publicKey = this.config.get<string>('telnyx.publicKey') ?? '';
  }

  /** Send one SMS. Throws TelnyxApiError (with retryable flag) on failure. */
  async sendMessage(req: TelnyxSendRequest): Promise<TelnyxSendResponse> {
    try {
      const { data } = await this.http.post<TelnyxSendResponse>('/messages', req);
      return data;
    } catch (err) {
      throw this.normaliseError(err);
    }
  }

  private normaliseError(err: unknown): TelnyxApiError {
    if (isAxiosError(err)) {
      const status = err.response?.status ?? null;
      const apiError = err.response?.data?.errors?.[0];
      const code = apiError?.code?.toString() ?? null;
      // 429 + 5xx are transient and worth retrying; 4xx (bad number, blocked)
      // are permanent and should not consume retries.
      const retryable = status === 429 || (status !== null && status >= 500) || status === null;
      const message = apiError?.detail ?? apiError?.title ?? err.message;
      return new TelnyxApiError(message, status, code, retryable);
    }
    return new TelnyxApiError((err as Error).message, null, null, true);
  }

  /**
   * Verify a Telnyx webhook's Ed25519 signature.
   * The signed payload is `${timestamp}|${rawBody}`; the public key is the
   * base64 raw 32-byte key from the Telnyx portal.
   */
  verifyWebhookSignature(rawBody: Buffer, signatureB64: string, timestamp: string): boolean {
    if (!this.publicKey) {
      this.logger.warn('TELNYX_PUBLIC_KEY not set — skipping webhook signature verification');
      return true;
    }
    try {
      const signedPayload = Buffer.concat([
        Buffer.from(`${timestamp}|`, 'utf8'),
        rawBody,
      ]);
      const keyObject = this.rawEd25519ToKeyObject(this.publicKey);
      return edVerify(null, signedPayload, keyObject, Buffer.from(signatureB64, 'base64'));
    } catch (err) {
      this.logger.error(`Webhook signature verification error: ${(err as Error).message}`);
      return false;
    }
  }

  /** Wrap a raw 32-byte Ed25519 public key in SPKI DER so crypto can use it. */
  private rawEd25519ToKeyObject(base64Key: string) {
    const raw = Buffer.from(base64Key, 'base64');
    const der = Buffer.concat([
      Buffer.from('302a300506032b6570032100', 'hex'), // Ed25519 SPKI prefix
      raw,
    ]);
    return createPublicKey({ key: der, format: 'der', type: 'spki' });
  }
}
