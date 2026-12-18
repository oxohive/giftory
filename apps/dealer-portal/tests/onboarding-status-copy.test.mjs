import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getDocumentsSummary, getPendingCopy } from '../src/lib/features/onboarding/statusCopy.ts'

test('no documents yet: tells the dealer the review has not started and what to do', () => {
  const s = getDocumentsSummary('pending_verification', 0, 3)
  assert.equal(s.submitted, false)
  assert.equal(s.tone, 'info')
  assert.match(s.title, /Upload your KYC documents/)
  assert.match(s.message, /not in review yet/)
})

test('partial upload: shows progress and how many are left (singular and plural)', () => {
  const two = getDocumentsSummary('under_review', 1, 3)
  assert.equal(two.submitted, false)
  assert.equal(two.title, '1 of 3 documents uploaded')
  assert.match(two.message, /remaining 2 documents/)
  const one = getDocumentsSummary('under_review', 2, 3)
  assert.match(one.message, /remaining 1 document /)
})

test('all documents uploaded: clearly says submitted and under review, and that an email follows', () => {
  for (const status of ['pending_verification', 'under_review']) {
    const s = getDocumentsSummary(status, 3, 3)
    assert.equal(s.submitted, true)
    assert.equal(s.tone, 'success')
    assert.match(s.title, /under review/)
    assert.match(s.message, /email you/)
  }
})

test('no upload summary once a decision is made', () => {
  assert.equal(getDocumentsSummary('approved', 3, 3), null)
  assert.equal(getDocumentsSummary('rejected', 3, 3), null)
})

test('/pending copy is accurate per status and points to the right next step', () => {
  const pending = getPendingCopy('pending_verification')
  assert.match(pending.intro, /not in review yet/)
  assert.equal(pending.action.href, '/onboarding/documents')

  const review = getPendingCopy('under_review')
  assert.match(review.intro, /under review/)
  assert.equal(review.action.href, '/onboarding/status')

  const other = getPendingCopy('something_else')
  assert.equal(other.action, null)
})
