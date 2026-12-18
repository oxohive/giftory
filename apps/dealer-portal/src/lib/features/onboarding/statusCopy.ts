/**
 * Plain-language copy for the dealer's onboarding state, kept pure so it can be unit tested and
 * shared by the upload screen and the `/pending` holding page.
 *
 * Backend lifecycle (apps/mercato dealer_onboarding): `pending_verification` -> first KYC document
 * upload -> `under_review` -> admin approves (`approved`) or rejects (`rejected`).
 */

export type DocumentsSummaryTone = 'info' | 'success'

export interface DocumentsSummary {
  tone: DocumentsSummaryTone
  title: string
  message: string
  /** True once every required document is on file and the application is with the reviewers. */
  submitted: boolean
}

export function getDocumentsSummary(
  kycStatus: string,
  uploadedCount: number,
  requiredCount: number,
): DocumentsSummary | null {
  if (kycStatus !== 'pending_verification' && kycStatus !== 'under_review') return null

  if (uploadedCount >= requiredCount) {
    return {
      tone: 'success',
      submitted: true,
      title: 'Documents submitted — your application is under review',
      message:
        'We have received all your KYC documents. Our team will review them and email you once a decision is made. You do not need to do anything else; you can still replace a document below while it is under review.',
    }
  }

  const remaining = requiredCount - uploadedCount
  return {
    tone: 'info',
    submitted: false,
    title: uploadedCount === 0 ? 'Upload your KYC documents to start the review' : `${uploadedCount} of ${requiredCount} documents uploaded`,
    message:
      uploadedCount === 0
        ? `Your application is not in review yet. Upload all ${requiredCount} documents below and we will start reviewing it.`
        : `Upload the remaining ${remaining} document${remaining === 1 ? '' : 's'} to complete your submission.`,
  }
}

export interface PendingCopy {
  intro: string
  /** Where the primary call to action should lead, if any. */
  action: { href: string; label: string } | null
}

export function getPendingCopy(kycStatus: string): PendingCopy {
  if (kycStatus === 'pending_verification') {
    return {
      intro:
        'Your application has been received, but it is not in review yet. Upload your KYC documents so we can start reviewing it.',
      action: { href: '/onboarding/documents', label: 'Upload KYC documents' },
    }
  }
  if (kycStatus === 'under_review') {
    return {
      intro:
        'Your documents have been received and your application is under review. We will email you once a decision is made.',
      action: { href: '/onboarding/status', label: 'View application details' },
    }
  }
  return {
    intro: 'Your dealer application is being reviewed. We will email you once a decision is made.',
    action: null,
  }
}
