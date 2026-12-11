export type TargetAiAgent = 'Gemini' | 'Claude' | 'Copilot' | 'ChatGPT' | 'MUSE';

export const TARGET_AI_AGENTS: TargetAiAgent[] = ['Gemini', 'Claude', 'Copilot', 'ChatGPT', 'MUSE'];

type TargetAgentCue = { label: string; pattern: RegExp; weight?: number };

const TARGET_AGENT_CUES: Record<TargetAiAgent, TargetAgentCue[]> = {
  Gemini: [
    { label: 'image', pattern: /\bimage(s)?\b/, weight: 2 },
    { label: 'photo', pattern: /\bphotos?\b|\bphotograph(s|y)?\b/, weight: 2 },
    { label: 'video', pattern: /\bvideos?\b/, weight: 2 },
    { label: 'audio', pattern: /\baudio\b|\bspeech\b/, weight: 2 },
    { label: 'multimodal', pattern: /\bmultimodal\b/, weight: 3 },
    { label: 'visual', pattern: /\bvisual(s)?\b|\billustrat(e|ion|ions)\b|\brender(s|ed|ing)?\b|\blighting\b|\bsunlit\b|\bcinematic\b/, weight: 1.5 },
    { label: 'diagram', pattern: /\bdiagrams?\b/, weight: 1.5 },
    { label: 'visual creation or analysis task', pattern: /\b(?:create|generate|edit|analy[sz]e|describe)\b[\s\S]{0,45}\b(?:images?|photos?|photographs?|videos?|diagrams?)\b|\b(?:images?|photos?|photographs?|videos?|diagrams?)\b[\s\S]{0,45}\b(?:create|generate|edit|analy[sz]e|describe)\b/, weight: 3 },
  ],
  Claude: [
    { label: 'analyze', pattern: /\banaly[sz](e|es|ed|ing|ation|ations|is)\b/, weight: 1.5 },
    { label: 'compare', pattern: /\bcompar(e|es|ed|ing|ison|isons)\b/, weight: 1.5 },
    { label: 'summarize', pattern: /\bsummar(y|ize|izes|ized|izing)\b/, weight: 1.5 },
    { label: 'research', pattern: /\bresearch\b|\bsynthesize\b|\bsynthesis\b/, weight: 1.5 },
    { label: 'report', pattern: /\breports?\b|\bbrief(s)?\b/ },
    { label: 'document', pattern: /\bdocument(s)?\b|\blong-form\b/, weight: 2 },
    { label: 'critique', pattern: /\bcritiques?\b|\bnuanced\b|\bpolicy\b|\blegal\b/, weight: 1.5 },
    { label: 'large document', pattern: /\blong context\b|\bmultiple documents\b|\bextensive document(s)?\b/, weight: 3 },
    { label: 'document analysis task', pattern: /\b(?:analy[sz]e|compare|summari[sz]e|synthesi[sz]e|review|critique)\b[\s\S]{0,50}\b(?:documents?|reports?|research|studies|proposals?|policies)\b|\b(?:documents?|reports?|research|studies|proposals?|policies)\b[\s\S]{0,50}\b(?:analy[sz]e|compare|summari[sz]e|synthesi[sz]e|review|critique)\b/, weight: 2.5 },
  ],
  Copilot: [
    { label: 'code', pattern: /\bcode\b|\bcoding\b|\bprogram(ming)?\b/, weight: 2 },
    { label: 'debug', pattern: /\bdebug(ging)?\b|\bbug(s)?\b/, weight: 2 },
    { label: 'refactor', pattern: /\brefactor(ing)?\b/, weight: 2 },
    { label: 'API', pattern: /\bapis?\b/, weight: 1.5 },
    { label: 'function', pattern: /\bfunctions?\b|\bcomponents?\b/ },
    { label: 'software', pattern: /\bsoftware\b|\bfrontend\b|\bbackend\b/, weight: 1.5 },
    { label: 'tests', pattern: /\btests?\b|\bunit testing\b/, weight: 1.5 },
    { label: 'programming language', pattern: /\btypescript\b|\bjavascript\b|\bpython\b|\brust\b|\bjava\b/, weight: 2 },
    { label: 'web app', pattern: /\bweb app(s)?\b|\bwebsite(s)?\b|\blanding page(s)?\b|\buser interface\b|\bui\b/, weight: 1.5 },
    { label: 'implementation', pattern: /\bimplement(ation|ations|ed|ing)?\b|\bbuild(ing)?\b/, weight: 1.5 },
    { label: 'software implementation task', pattern: /\b(?:build|create|write|debug|refactor|implement)\b[\s\S]{0,45}\b(?:code|software|apps?|websites?|apis?|functions?|tests?)\b|\b(?:code|software|apps?|websites?|apis?|functions?|tests?)\b[\s\S]{0,45}\b(?:build|create|write|debug|refactor|implement)\b/, weight: 3 },
  ],
  ChatGPT: [
    { label: 'explain', pattern: /\bexplain(s|ed|ing)?\b/, weight: 1.5 },
    { label: 'teach', pattern: /\bteach(es|ing)?\b|\btutor(ing)?\b/, weight: 2 },
    { label: 'brainstorm', pattern: /\bbrainstorm(ing)?\b|\bideas?\b/, weight: 1.5 },
    { label: 'plan', pattern: /\bplans?\b|\bplanning\b|\broadmap\b/ },
    { label: 'calculate', pattern: /\bcalculat(e|es|ed|ing|ion|ions)\b|\bmath\b/, weight: 1.5 },
    { label: 'step-by-step', pattern: /\bstep[- ]by[- ]step\b|\bhow to\b/ },
    { label: 'translate', pattern: /\btranslat(e|es|ed|ing|ion|ions)\b/, weight: 1.5 },
    { label: 'guided explanation task', pattern: /\b(?:explain|teach|tutor|walk me through)\b[\s\S]{0,45}\b(?:step[- ]by[- ]step|beginner|basics|concept|how to)\b/, weight: 2 },
  ],
  MUSE: [
    { label: 'poem', pattern: /\bpoem(s)?\b|\bpoetry\b/, weight: 3 },
    { label: 'song', pattern: /\bsongs?\b|\blyrics?\b|\bmelod(y|ies)\b/, weight: 3 },
    { label: 'story', pattern: /\bstor(y|ies)\b|\bfiction\b|\bnarrative(s)?\b/, weight: 3 },
    { label: 'screenplay', pattern: /\bscreenplays?\b|\bscripts?\b/, weight: 3 },
    { label: 'character', pattern: /\bcharacters?\b|\bworldbuilding\b/, weight: 1.5 },
    { label: 'creative writing', pattern: /\bcreative writing\b|\bimag(inative|ination)\b/, weight: 2 },
    { label: 'creative writing task', pattern: /\b(?:write|compose|create|develop)\b[\s\S]{0,45}\b(?:poems?|poetry|songs?|lyrics?|stories|fiction|narratives?|screenplays?|scripts?)\b/, weight: 3 },
  ],
};

export function recommendTargetAgent(prompt: string): { agent: TargetAiAgent | null; reason: string } {
  const normalized = prompt.toLowerCase();
  const ranked = TARGET_AI_AGENTS.map((agent, order) => {
    const matches = TARGET_AGENT_CUES[agent].filter(({ pattern }) => pattern.test(normalized));
    return {
      agent,
      order,
      matches,
      score: matches.reduce((score, cue) => score + (cue.weight ?? 1), 0),
    };
  }).sort((a, b) => b.score - a.score || a.order - b.order);

  const recommendation = ranked[0];
  if (recommendation.matches.length === 0) {
    if (normalized.trim().split(/\s+/).filter(Boolean).length < 3) {
      return {
        agent: null,
        reason: 'Add a little more detail so the recommendation can match your task.',
      };
    }

    return {
      agent: 'ChatGPT',
      reason: 'No specialized task cues were found; ChatGPT is the general-purpose fallback.',
    };
  }

  return {
    agent: recommendation.agent,
    reason: `Matched prompt cues: ${recommendation.matches.map(({ label }) => `“${label}”`).join(', ')}.`,
  };
}
