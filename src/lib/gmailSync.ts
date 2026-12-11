/**
 * 1-Click Gmail OAuth & Email Sync Engine
 * Uses official Google Identity Services (accounts.google.com/gsi/client)
 * and Gmail REST API v1 to send recruiter emails and sync replies directly from Gmail.
 */

export interface GmailSyncedMessage {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  isReply: boolean;
}

export interface GmailSession {
  accessToken: string;
  emailAddress: string;
  expiresAt: number;
}

const GMAIL_SCOPES =
  'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/userinfo.email';

const GMAIL_CLIENT_ID_STORAGE = 'talentpulse_gmail_client_id';
const GMAIL_SESSION_STORAGE = 'talentpulse_gmail_session';

export const DEFAULT_GMAIL_CLIENT_ID =
  '';

export function loadGmailClientId(): string {
  try {
    return localStorage.getItem(GMAIL_CLIENT_ID_STORAGE) || DEFAULT_GMAIL_CLIENT_ID;
  } catch {
    return DEFAULT_GMAIL_CLIENT_ID;
  }
}

export function saveGmailClientId(clientId: string): void {
  try {
    if (!clientId) localStorage.removeItem(GMAIL_CLIENT_ID_STORAGE);
    else localStorage.setItem(GMAIL_CLIENT_ID_STORAGE, clientId.trim());
  } catch {
    // ignore storage errors
  }
}

export function loadGmailSession(): GmailSession | null {
  try {
    const raw = localStorage.getItem(GMAIL_SESSION_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GmailSession;
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(GMAIL_SESSION_STORAGE);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveGmailSession(session: GmailSession | null): void {
  try {
    if (!session) localStorage.removeItem(GMAIL_SESSION_STORAGE);
    else localStorage.setItem(GMAIL_SESSION_STORAGE, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

function loadGoogleGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing && (window as unknown as { google?: { accounts?: unknown } }).google?.accounts) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services script.'));
    document.head.appendChild(script);
  });
}

export async function connectGmailOneClick(clientId: string): Promise<GmailSession> {
  const cleanId = clientId.trim();
  if (!cleanId) {
    throw new Error('Google OAuth Client ID is required for direct browser Gmail API access.');
  }

  await loadGoogleGsiScript();

  const token = await new Promise<{ access_token: string; expires_in?: number }>((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const googleObj = (window as any).google;
    if (!googleObj?.accounts?.oauth2) {
      reject(new Error('Google Identity OAuth2 library unavailable.'));
      return;
    }

    const tokenClient = googleObj.accounts.oauth2.initTokenClient({
      client_id: cleanId,
      scope: GMAIL_SCOPES,
      callback: (resp: { access_token?: string; expires_in?: number; error?: string }) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google sign-in was cancelled or denied.'));
        } else {
          resolve({ access_token: resp.access_token, expires_in: resp.expires_in });
        }
      }
    });
    tokenClient.requestAccessToken({ prompt: 'consent' });
  });

  // Resolve user email
  let emailAddress = 'Connected Gmail';
  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${token.access_token}` }
  });
  if (userInfoRes.ok) {
    const info = (await userInfoRes.json()) as { email?: string };
    if (info.email) emailAddress = info.email;
  }

  const session: GmailSession = {
    accessToken: token.access_token,
    emailAddress,
    expiresAt: Date.now() + ((token.expires_in || 3500) * 1000)
  };
  saveGmailSession(session);
  return session;
}

export async function syncRecruiterEmails(
  accessToken: string,
  maxResults = 10,
  customQuery = '(interview OR shortlist OR recruiter OR hiring OR application) newer_than:60d'
): Promise<Array<GmailSyncedMessage & { extractedCode?: string }>> {
  const q = encodeURIComponent(customQuery);
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=${q}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );

  if (!listRes.ok) {
    throw new Error(`Gmail API HTTP ${listRes.status} listing messages`);
  }

  const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId: string }> };
  const ids = listData.messages || [];
  if (ids.length === 0) return [];

  const detailed = await Promise.all(
    ids.slice(0, maxResults).map(async (m) => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${accessToken}` }
        }
      );
      if (!msgRes.ok) return null;
      const msgJson = (await msgRes.json()) as {
        id: string;
        threadId: string;
        snippet?: string;
        payload?: { headers?: Array<{ name: string; value: string }> };
      };
      const headers = msgJson.payload?.headers || [];
      const getH = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
      const subject = getH('Subject') || '(No Subject)';
      const snippet = msgJson.snippet || '';
      const codeMatch = `${subject} ${snippet}`.match(/\b(?:code|otp|pin|verification)[:\s#-]*([0-9]{4,8})\b/i);
      const item: GmailSyncedMessage & { extractedCode?: string } = {
        id: msgJson.id,
        threadId: msgJson.threadId,
        from: getH('From') || 'Unknown',
        subject,
        date: getH('Date') || '',
        snippet,
        isReply: subject.toLowerCase().startsWith('re:'),
        ...(codeMatch?.[1] ? { extractedCode: codeMatch[1] } : {})
      };
      return item;
    })
  );

  return detailed.filter((x): x is GmailSyncedMessage & { extractedCode?: string } => x !== null);
}

export async function syncVerificationAndConfirmationEmails(
  accessToken: string,
  maxResults = 12
) {
  return syncRecruiterEmails(
    accessToken,
    maxResults,
    '(verification OR OTP OR "verify your" OR "application received" OR "thank you for applying" OR interview OR shortlist OR Wellfound OR Naukri OR Workday OR LinkedIn) newer_than:45d'
  );
}

function encodeBase64UrlUtf8(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface GmailAttachmentInput {
  filename: string;
  mimeType: string;
  base64Data: string;
}

export function buildRfc2822Email(params: {
  to: string;
  subject: string;
  body: string;
  attachment?: GmailAttachmentInput | null;
}): string {
  if (!params.attachment?.base64Data) {
    return [
      `To: ${params.to}`,
      `Subject: ${params.subject}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'MIME-Version: 1.0',
      '',
      params.body
    ].join('\r\n');
  }

  const boundary = `tp_bound_${Date.now().toString(36)}`;
  const cleanName = params.attachment.filename.replace(/[\r\n"]/g, '_');
  const wrappedB64 = params.attachment.base64Data.replace(/(.{76})/g, '$1\r\n');

  return [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    params.body,
    '',
    `--${boundary}`,
    `Content-Type: ${params.attachment.mimeType || 'application/pdf'}; name="${cleanName}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${cleanName}"`,
    '',
    wrappedB64,
    '',
    `--${boundary}--`
  ].join('\r\n');
}

export async function sendEmailViaGmailApi(
  accessToken: string,
  params: { to: string; subject: string; body: string; attachment?: GmailAttachmentInput | null }
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const rfc2822 = buildRfc2822Email(params);

  const raw = encodeBase64UrlUtf8(rfc2822);
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ raw })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return {
      ok: false,
      error: (err as { error?: { message?: string } }).error?.message || `HTTP ${res.status}`
    };
  }

  const data = (await res.json()) as { id?: string };
  return { ok: true, messageId: data.id };
}
