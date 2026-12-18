import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { collectAttachments, formatAttachmentList, formatSavedDraftAttachments, messageStatus } from '../dist/message-parts.js';

// A draft with a text body and two PDFs, one nested inside a mixed part, the
// shape Gmail returns for drafts.get(format: 'full').
const DRAFT_WITH_TWO_PDFS = {
    mimeType: 'multipart/mixed',
    parts: [
        {
            mimeType: 'multipart/alternative',
            parts: [
                { mimeType: 'text/plain', body: { size: 5, data: 'aGVsbG8' } },
                { mimeType: 'text/html', body: { size: 12, data: 'PHA-aGVsbG88L3A-' } },
            ],
        },
        { mimeType: 'application/pdf', filename: 'w9.pdf', body: { attachmentId: 'att-1', size: 20480 } },
        {
            mimeType: 'multipart/mixed',
            parts: [
                { mimeType: 'application/pdf', filename: 'consent.pdf', body: { attachmentId: 'att-2', size: 4096 } },
            ],
        },
    ],
};

describe('messageStatus', () => {
    it('marks a draft, a sent message and a received message', () => {
        assert.equal(messageStatus(['DRAFT']), 'DRAFT (not sent)');
        assert.equal(messageStatus(['SENT']), 'SENT');
        assert.equal(messageStatus(['INBOX', 'UNREAD', 'CATEGORY_PERSONAL']), 'RECEIVED');
    });

    it('never calls a draft sent, whatever other labels it has', () => {
        assert.equal(messageStatus(['SENT', 'INBOX', 'DRAFT']), 'DRAFT (not sent)');
    });

    it('marks mail Chris sent to himself as sent', () => {
        assert.equal(messageStatus(['SENT', 'INBOX']), 'SENT');
    });

    it('says unknown when Gmail returns no labels', () => {
        assert.equal(messageStatus(undefined), 'unknown');
        assert.equal(messageStatus([]), 'unknown');
    });
});

describe('collectAttachments', () => {
    it('finds attachments at any depth, in order', () => {
        assert.deepEqual(collectAttachments(DRAFT_WITH_TWO_PDFS), [
            { id: 'att-1', filename: 'w9.pdf', mimeType: 'application/pdf', size: 20480 },
            { id: 'att-2', filename: 'consent.pdf', mimeType: 'application/pdf', size: 4096 },
        ]);
    });

    it('returns none for a body-only message or a missing payload', () => {
        assert.deepEqual(collectAttachments({ mimeType: 'text/plain', body: { size: 5, data: 'aGVsbG8' } }), []);
        assert.deepEqual(collectAttachments(undefined), []);
    });
});

describe('formatAttachmentList', () => {
    it('keeps the read_email format', () => {
        assert.equal(
            formatAttachmentList(collectAttachments(DRAFT_WITH_TWO_PDFS)),
            '\n\nAttachments (2):\n' +
            '- w9.pdf (application/pdf, 20 KB, ID: att-1)\n' +
            '- consent.pdf (application/pdf, 4 KB, ID: att-2)'
        );
        assert.equal(formatAttachmentList([]), '');
    });

    it('says "none" when asked, so a missing list is never mistaken for an omission', () => {
        assert.equal(formatAttachmentList([], { showNone: true }), '\n\nAttachments: none');
    });
});

describe('formatSavedDraftAttachments', () => {
    it('names the files Gmail kept on the saved draft, or says none', () => {
        assert.equal(formatSavedDraftAttachments(collectAttachments(DRAFT_WITH_TWO_PDFS)),
            '\nAttachments on the saved draft (2): w9.pdf, consent.pdf');
        assert.equal(formatSavedDraftAttachments([]), '\nAttachments on the saved draft: none');
    });
});
