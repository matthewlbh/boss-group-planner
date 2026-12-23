import { describe, expect, it } from 'vitest'
import { parseHash } from '../../src/router'

describe('parseHash', () => {
  it.each([
    ['', { step: 'courses' }],
    ['#/people', { step: 'people' }],
    ['#/results/3', { step: 'results', detail: '3' }],
    ['#/nonsense', { step: 'courses' }],
  ])('%s', (hash, expected) => expect(parseHash(hash)).toEqual(expected))
})
