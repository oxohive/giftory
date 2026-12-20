/**
 * Regression test for the `.yarn/patches/@open-mercato-core-*.patch` guard.
 *
 * Workflow input/output mappings are dot-paths authored in workflow definitions. Unpatched,
 * a mapping key such as `__proto__.X` or `constructor.prototype.X` wrote straight onto
 * `Object.prototype`, which on Node also leaks into `process.env` lookups and into the
 * environment of every spawned child process. These tests fail if the patch is lost
 * (for example after an @open-mercato/core upgrade).
 */
import { afterEach, describe, expect, it } from '@jest/globals'
import { mapAgentResultToContext } from '@open-mercato/core/modules/workflows/lib/agent-result-mapping'
import { mapSubWorkflowOutput } from '@open-mercato/core/modules/workflows/lib/step-handler'

type Envelope = Parameters<typeof mapAgentResultToContext>[0]

const envelope = {
  kind: 'proposal',
  agentId: 'agent-1',
  proposalId: 'proposal-1',
  proposalPayload: { riskScore: 7 },
  data: { value: 'polluted' },
  artifacts: [],
} as unknown as Envelope

const UNSAFE_TARGETS = [
  '__proto__.PP_TEST_PROTO',
  'constructor.prototype.PP_TEST_CTOR',
  'nested.__proto__.PP_TEST_NESTED',
  'prototype.PP_TEST_PROTOTYPE',
]

function prototypeIsClean() {
  const probe = {} as Record<string, unknown>
  return ['PP_TEST_PROTO', 'PP_TEST_CTOR', 'PP_TEST_NESTED', 'PP_TEST_PROTOTYPE'].every(
    (key) => probe[key] === undefined && process.env[key] === undefined,
  )
}

afterEach(() => {
  for (const key of ['PP_TEST_PROTO', 'PP_TEST_CTOR', 'PP_TEST_NESTED', 'PP_TEST_PROTOTYPE']) {
    delete (Object.prototype as Record<string, unknown>)[key]
  }
})

describe('workflow mapping prototype-pollution guard', () => {
  it.each(UNSAFE_TARGETS)('agent output mapping rejects %s without polluting Object.prototype', (target: string) => {
    expect(() => mapAgentResultToContext(envelope, { [target]: 'data.value' })).toThrow(/unsafe mapping path/)
    expect(prototypeIsClean()).toBe(true)
  })

  it.each(UNSAFE_TARGETS)('sub-workflow output mapping rejects %s without polluting Object.prototype', (target: string) => {
    expect(() => mapSubWorkflowOutput({ value: 'polluted' }, { [target]: 'value' }, undefined)).toThrow(
      /unsafe mapping path/,
    )
    expect(prototypeIsClean()).toBe(true)
  })

  it('still maps ordinary nested paths', () => {
    expect(mapAgentResultToContext(envelope, { 'review.score': 'proposalPayload.riskScore' })).toEqual({
      review: { score: 7 },
    })
    expect(mapSubWorkflowOutput({ a: { b: 1 } }, { 'out.value': 'a.b' }, undefined)).toEqual({
      outputData: { out: { value: 1 } },
    })
  })
})
