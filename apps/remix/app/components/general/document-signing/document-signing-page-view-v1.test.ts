import { RecipientRole, SigningStatus } from '@prisma/client';
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Minimal hooks harness: renders the REAL DocumentSigningPageViewV1 tree so the
// <DocumentSigningAutoSign> mount point (inside vs outside the signing widget) is
// asserted on production output, not on a mocked component.
const harness = vi.hoisted(() => ({
  completeDocumentWithToken: vi.fn().mockResolvedValue({ status: 'OK' }),
  hookIndex: 0,
  hookState: [] as unknown[],
}));

vi.mock('react', async () => {
  const react = await vi.importActual<typeof import('react')>('react');

  return {
    ...react,
    useMemo: <T>(factory: () => T) => factory(),
    useState: <T>(initialValue: T) => {
      const index = harness.hookIndex++;
      harness.hookState[index] ??= initialValue;

      return [
        harness.hookState[index] as T,
        (value: T | ((current: T) => T)) => {
          harness.hookState[index] =
            typeof value === 'function' ? (value as (current: T) => T)(harness.hookState[index] as T) : value;
        },
      ];
    },
  };
});

vi.mock('@documenso/lib/utils/envelope-download', () => ({
  getDocumentDataUrlForPdfViewer: () => 'https://example.com/doc.pdf',
}));
vi.mock('@documenso/trpc/react', () => ({
  trpc: {
    recipient: {
      completeDocumentWithToken: {
        useMutation: () => ({
          mutateAsync: harness.completeDocumentWithToken,
          isPending: false,
          isSuccess: false,
        }),
      },
    },
  },
}));
vi.mock('@documenso/ui/components/document/document-read-only-fields', () => ({
  DocumentReadOnlyFields: 'document-read-only-fields',
}));
vi.mock('@documenso/ui/primitives/button', () => ({ Button: 'button' }));
vi.mock('@documenso/ui/primitives/card', () => ({ Card: 'card', CardContent: 'card-content' }));
vi.mock('@documenso/ui/primitives/element-visible', () => ({ ElementVisible: 'element-visible' }));
vi.mock('@lingui/react/macro', () => ({ Trans: 'trans' }));
vi.mock('lucide-react', () => ({ LucideChevronDown: 'chevron-down', LucideChevronUp: 'chevron-up' }));
vi.mock('~/components/general/document-signing/document-signing-attachments-popover', () => ({
  DocumentSigningAttachmentsPopover: 'attachments-popover',
}));
vi.mock('~/components/general/document-signing/document-signing-auto-sign', () => ({
  DocumentSigningAutoSign: 'auto-sign',
}));
vi.mock('~/components/general/document-signing/document-signing-checkbox-field', () => ({
  DocumentSigningCheckboxField: 'checkbox-field',
}));
vi.mock('~/components/general/document-signing/document-signing-date-field', () => ({
  DocumentSigningDateField: 'date-field',
}));
vi.mock('~/components/general/document-signing/document-signing-dropdown-field', () => ({
  DocumentSigningDropdownField: 'dropdown-field',
}));
vi.mock('~/components/general/document-signing/document-signing-email-field', () => ({
  DocumentSigningEmailField: 'email-field',
}));
vi.mock('~/components/general/document-signing/document-signing-form', () => ({
  DocumentSigningForm: 'document-signing-form',
}));
vi.mock('~/components/general/document-signing/document-signing-initials-field', () => ({
  DocumentSigningInitialsField: 'initials-field',
}));
vi.mock('~/components/general/document-signing/document-signing-name-field', () => ({
  DocumentSigningNameField: 'name-field',
}));
vi.mock('~/components/general/document-signing/document-signing-number-field', () => ({
  DocumentSigningNumberField: 'number-field',
}));
vi.mock('~/components/general/document-signing/document-signing-radio-field', () => ({
  DocumentSigningRadioField: 'radio-field',
}));
vi.mock('~/components/general/document-signing/document-signing-reject-dialog', () => ({
  DocumentSigningRejectDialog: 'reject-dialog',
}));
vi.mock('~/components/general/document-signing/document-signing-signature-field', () => ({
  DocumentSigningSignatureField: 'signature-field',
}));
vi.mock('~/components/general/document-signing/document-signing-text-field', () => ({
  DocumentSigningTextField: 'text-field',
}));
vi.mock('~/components/general/pdf-viewer/pdf-viewer-lazy', () => ({ default: 'pdf-viewer-lazy' }));
vi.mock('./document-signing-auth-provider', () => ({
  useRequiredDocumentSigningAuthContext: () => ({ derivedRecipientAccessAuth: [], user: null }),
}));
vi.mock('./document-signing-complete-dialog', () => ({
  DocumentSigningCompleteDialog: 'complete-dialog',
}));
vi.mock('./document-signing-recipient-provider', () => ({
  DocumentSigningRecipientProvider: 'recipient-provider',
}));

import { DocumentSigningPageViewV1, type DocumentSigningPageViewV1Props } from './document-signing-page-view-v1';

type ElementProps = { children?: ReactNode; className?: string };

const elements = (node: ReactNode): ReactElement<ElementProps>[] => {
  if (Array.isArray(node)) {
    return node.flatMap(elements);
  }
  if (!node || typeof node !== 'object' || !('props' in node)) {
    return [];
  }
  const element = node as ReactElement<ElementProps>;
  return [element, ...elements(element.props.children)];
};

// Ancestors of the first element satisfying `predicate`, nearest first.
const ancestorsOf = (node: ReactNode, predicate: (element: ReactElement<ElementProps>) => boolean) => {
  const path: Array<ReactElement<ElementProps>> = [];
  const walk = (current: ReactNode): boolean => {
    if (Array.isArray(current)) {
      return current.some(walk);
    }
    if (!current || typeof current !== 'object' || !('props' in current)) {
      return false;
    }
    const element = current as ReactElement<ElementProps>;
    if (predicate(element)) {
      return true;
    }
    path.push(element);
    const found = walk(element.props.children);
    if (!found) {
      path.pop();
    }
    return found;
  };
  return walk(node) ? path : [];
};

const mountV1 = (role: RecipientRole = RecipientRole.SIGNER) => {
  harness.hookIndex = 0;
  harness.hookState = [];

  const recipient = {
    id: 1,
    token: 'token-v1',
    email: 'vet@example.com',
    name: 'Dr Vet',
    role,
    signingStatus: SigningStatus.NOT_SIGNED,
    fields: [],
  };

  const props: DocumentSigningPageViewV1Props = {
    // ponytail: harness uses minimal props; cast to the prop type for tsc, runtime ignores extras.
    recipient: recipient as unknown as DocumentSigningPageViewV1Props['recipient'],
    document: {
      id: 101,
      envelopeId: 'env-101',
      title: 'Certificate',
      teamId: 1,
      user: { name: 'Sender', email: 'sender@example.com' },
      envelopeItems: [{ id: 'item-1', envelopeId: 'env-101', documentData: { id: 'doc-1' } }],
      documentData: { id: 'doc-1' },
      documentMeta: null,
    } as unknown as DocumentSigningPageViewV1Props['document'],
    fields: [],
    completedFields: [],
    isRecipientsTurn: true,
    branding: { brandingEnabled: false, brandingLogo: '' },
    includeSenderDetails: false,
  };

  return DocumentSigningPageViewV1(props) as ReactElement<ElementProps>;
};

describe('DocumentSigningPageViewV1 fill-action placement', () => {
  beforeEach(() => {
    harness.completeDocumentWithToken = vi.fn().mockResolvedValue({ status: 'OK' });
  });

  it('mounts <DocumentSigningAutoSign> inside the signing widget, before <DocumentReadOnlyFields>', () => {
    const view = mountV1();

    const autoSign = elements(view).find((element) => element.type === 'auto-sign');
    expect(autoSign).toBeDefined();

    const chain = ancestorsOf(view, (element) => element.type === 'auto-sign');
    expect(chain.some((element) => element.props.className?.includes('group/document-widget'))).toBe(true);
    expect(chain.some((element) => element.type === 'document-signing-form')).toBe(false);

    const readOnly = elements(view).find((element) => element.type === 'document-read-only-fields');
    expect(readOnly).toBeDefined();

    // The read-only fields block sits after the widget; the fill action must precede it.
    if (!autoSign || !readOnly) {
      throw new Error('unreachable: presence asserted above');
    }
    const order = elements(view);
    expect(order.indexOf(autoSign)).toBeLessThan(order.indexOf(readOnly));
  });

  it('hides <DocumentSigningAutoSign> for the ASSISTANT role', () => {
    const view = mountV1(RecipientRole.ASSISTANT);

    expect(elements(view).some((element) => element.type === 'auto-sign')).toBe(false);
  });
});
