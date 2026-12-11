import assert from 'node:assert/strict'
import test from 'node:test'
import { recommendTargetAgent } from '../src/assets/components/dashboard/targetAgentRecommendation'

test('does not select an agent before prompt text is entered', () => {
  const recommendation = recommendTargetAgent('')
  assert.equal(recommendation.agent, null)
  assert.match(recommendation.reason, /more detail/)
})

test('asks for more detail when a short prompt has no task signal', () => {
  assert.equal(recommendTargetAgent('help me').agent, null)
})

test('recommends Copilot for software implementation cues', () => {
  const recommendation = recommendTargetAgent('Build a responsive website and add TypeScript unit tests')
  assert.equal(recommendation.agent, 'Copilot')
  assert.match(recommendation.reason, /website|implementation|tests/i)
})

test('recommends Claude for document analysis tasks', () => {
  const recommendation = recommendTargetAgent('Compare and summarize these research reports')
  assert.equal(recommendation.agent, 'Claude')
})

test('recommends Gemini for image creation tasks', () => {
  assert.equal(recommendTargetAgent('Create an image of a quiet forest at sunrise').agent, 'Gemini')
})

test('recommends MUSE for creative writing tasks', () => {
  assert.equal(recommendTargetAgent('Write a short poem about a lighthouse').agent, 'MUSE')
})

test('recommends ChatGPT for guided explanations', () => {
  assert.equal(recommendTargetAgent('Teach me how to solve linear equations step by step').agent, 'ChatGPT')
})

test('uses ChatGPT as the fallback for a detailed general request', () => {
  assert.equal(recommendTargetAgent('Please help me organize my thoughts for tomorrow').agent, 'ChatGPT')
})
