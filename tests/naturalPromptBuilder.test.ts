import assert from 'node:assert/strict'
import test from 'node:test'
import { buildNaturalPrompt } from '../src/assets/components/dashboard/naturalPromptBuilder'

test('preserves a user brief and adds natural coding guidance without headings', () => {
  const brief = 'Build a landing page for my budgeting app. Show the pricing and make it work on mobile.'
  const prompt = buildNaturalPrompt(brief, 'Coding')

  assert.ok(prompt.startsWith(brief))
  assert.match(prompt, /Please build what I described/)
  assert.match(prompt, /Stay within the details I provided/)
  assert.doesNotMatch(prompt, /^#{1,6}\s/m)
  assert.doesNotMatch(prompt, /TARGET AI|OBJECTIVE|EXECUTION REQUIREMENTS/)
})

test('adds research guidance for a research prompt', () => {
  assert.match(
    buildNaturalPrompt('Compare the two proposals and summarize the differences.', 'Research'),
    /well-supported and where there is uncertainty/,
  )
})

test('adds image-preservation guidance for an image prompt', () => {
  assert.match(
    buildNaturalPrompt('Edit this photo but keep the face unchanged.', 'Image'),
    /preserving any details I specifically asked to keep unchanged/,
  )
})

test('returns an empty result for a blank brief', () => {
  assert.equal(buildNaturalPrompt('  ', 'Coding'), '')
})
