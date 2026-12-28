// One hit per evidence group, no matter how many repositories match.
// A language alone does not imply a specialist capability.
const rules = [
  ['AI & LLM Systems', [
    ['language-models', ['llm', 'llms', 'large-language-models']],
    ['multi-agent', ['multi-agent', 'multi-agent-systems']],
    ['agent-routing', ['agent-routing', 'agent-orchestration']],
    ['model-api', ['openai', 'anthropic', 'gemini-api']],
    ['retrieval', ['rag', 'retrieval-augmented-generation']],
  ]],
  ['ML & Vision', [
    ['imaging', ['medical-imaging', 'computer-vision', 'image-processing']],
    ['biosignals', ['ecg', 'eeg', 'biosignal-processing']],
    ['ocr', ['ocr', 'optical-character-recognition']],
    ['document-extraction', ['document-extraction', 'document-ai']],
    ['model-training', ['model-training', 'fine-tuning']],
  ]],
  ['Distributed Backend', [
    ['service-api', ['fastapi', 'grpc', 'rest-api', 'graphql']],
    ['durable-workflows', ['temporal', 'durable-execution', 'durable-workflows']],
    ['persistent-state', ['postgresql', 'event-sourcing', 'persistence']],
    ['messaging', ['kafka', 'rabbitmq', 'nats']],
    ['distributed-tracing', ['distributed-tracing', 'opentelemetry']],
  ]],
  ['Realtime & Voice', [
    ['realtime-media', ['livekit', 'webrtc']],
    ['telephony', ['twilio', 'sip']],
    ['agent-handoff', ['agent-handoff', 'voice-agent-routing']],
    ['speech-recognition', ['speech-to-text', 'speech-recognition', 'asr']],
    ['speech-synthesis', ['tts', 'text-to-speech']],
  ]],
  ['Full-Stack & Cloud', [
    ['web-client', ['nextjs', 'react', 'vue', 'svelte'], r => r.languages.includes('TypeScript')],
    ['server-runtime', ['fastapi', 'django', 'express'], r => r.languages.some(l => ['Go', 'Rust', 'Java'].includes(l))],
    ['containers', ['docker', 'kubernetes'], r => r.languages.includes('Dockerfile')],
    ['automation', [], r => r.workflows > 0],
    ['cloud-platform', ['aws', 'azure', 'gcp', 'terraform']],
  ]],
];

export const evidenceNames = rules.flatMap(([, groups]) => groups.map(([name]) => name));
export const axisLabels = rules.map(([label]) => label);

export function scoreCoverage(hits, possible) {
  if (!Number.isFinite(hits) || !Number.isFinite(possible) || possible <= 0) {
    throw new Error('Invalid radar evidence counts');
  }
  return Math.max(0, Math.min(100, Math.round(100 * hits / possible)));
}

export function deriveRadar({ projects, github }) {
  const products = github.repositories.filter(repo => repo.name.toLowerCase() !== github.login.toLowerCase());
  return rules.map(([label, groups]) => {
    const matches = [];
    for (const [key, topics, check] of groups) {
      const api = products.filter(r => r.topics.some(topic => topics.includes(topic)) || check?.(r)).map(r => r.name);
      const configured = projects.filter(p => p.evidence.includes(key)).map(p => p.name);
      if (api.length || configured.length) matches.push({ key, GITHUB_API: api, CONFIGURED: configured });
    }
    return { label, matches, score: scoreCoverage(matches.length, groups.length) };
  });
}
