export type PromptTaskType = 'Coding' | 'Research' | 'Image'

const taskGuidance: Record<PromptTaskType, string> = {
  Coding:
    'Please build what I described, following the design and platform details I mentioned. Make the result complete, clear, and straightforward to use.',
  Research:
    'Please respond directly to my request and organize the answer around the points I raised. Make clear what is well-supported and where there is uncertainty.',
  Image:
    'Please create or edit the image to match my description, preserving any details I specifically asked to keep unchanged.',
}

export function buildNaturalPrompt(userBrief: string, taskType: PromptTaskType): string {
  const brief = userBrief.trim()
  if (!brief) return ''

  return [
    brief,
    taskGuidance[taskType],
    "Stay within the details I provided. Don't add facts, requirements, or visual elements I didn't ask for. If something essential is missing, ask me instead of guessing.",
  ].join('\n\n')
}
