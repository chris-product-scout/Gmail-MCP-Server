// Parts of a message read shared across tools: the attachment listing (so a draft
// read-back shows the same "Attachments (N):" block a message read does) and the
// draft/sent/received status.

import type { GmailMessagePart } from './body-text.js';

export interface EmailAttachment {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
}

export type MessageStatus = 'DRAFT (not sent)' | 'SENT' | 'RECEIVED' | 'unknown';

/**
 * Whether a message is an unsent draft, sent, or received, from its Gmail labels.
 * A draft has From, To and Date headers like a sent message, so only the label tells
 * them apart. No labels at all means "unknown", never a guess.
 *
 * Text outputs print this on its own "Status:" line. Never append it to the "ID:" line:
 * recruiter-bot's gmailIds() and the box's ps-screen-email-check.mjs match that line.
 */
export function messageStatus(labelIds: string[] | undefined | null): MessageStatus {
    if (!labelIds || labelIds.length === 0) return 'unknown';
    if (labelIds.includes('DRAFT')) return 'DRAFT (not sent)';
    if (labelIds.includes('SENT')) return 'SENT';
    return 'RECEIVED';
}

/** Every part with an attachment ID, at any depth, in document order. */
export function collectAttachments(payload: GmailMessagePart | undefined | null): EmailAttachment[] {
    const attachments: EmailAttachment[] = [];
    const walk = (part: GmailMessagePart) => {
        if (part.body && part.body.attachmentId) {
            attachments.push({
                id: part.body.attachmentId,
                filename: part.filename || `attachment-${part.body.attachmentId}`,
                mimeType: part.mimeType || 'application/octet-stream',
                size: part.body.size || 0,
            });
        }
        if (part.parts) part.parts.forEach(walk);
    };
    if (payload) walk(payload);
    return attachments;
}

/** The line draft_email / update_draft append after reading the saved draft back. */
export function formatSavedDraftAttachments(attachments: EmailAttachment[]): string {
    return attachments.length === 0
        ? '\nAttachments on the saved draft: none'
        : `\nAttachments on the saved draft (${attachments.length}): ${attachments.map(a => a.filename).join(', ')}`;
}

/**
 * The text block appended after a body. Empty when there are no attachments,
 * unless showNone is set: then "Attachments: none", so a reader can tell "no
 * files" from "this tool doesn't list files".
 */
export function formatAttachmentList(attachments: EmailAttachment[], opts: { showNone?: boolean } = {}): string {
    if (attachments.length === 0) return opts.showNone ? '\n\nAttachments: none' : '';
    return `\n\nAttachments (${attachments.length}):\n` +
        attachments.map(a => `- ${a.filename} (${a.mimeType}, ${Math.round(a.size / 1024)} KB, ID: ${a.id})`).join('\n');
}
