// Where the agents' models come from. AGENT_PROVIDER picks one; without it,
// Ollama Cloud is used when OLLAMA_API_KEY is set, and OpenRouter otherwise.
//
// The coder and reviewer use different model families, so the reviewer is not
// checking its own habits. AGENT_MODELS_<ROLE> (a comma list) overrides a role.

export const PROVIDERS = {
  "ollama-cloud": {
    url: "https://ollama.com/v1/chat/completions",
    keyEnv: "OLLAMA_API_KEY",
    models: {
      planner: ["glm-5.4", "kimi-k3"],
      coder: ["glm-5.4", "kimi-k3"],
      reviewer: ["deepseek-v4-pro", "kimi-k3"],
    },
  },
  // Your own Ollama, signed in to Ollama Cloud; for trying runs locally.
  "ollama-local": {
    url: "http://localhost:11434/v1/chat/completions",
    keyEnv: null,
    models: {
      planner: ["glm-5.4:cloud", "kimi-k3:cloud"],
      coder: ["glm-5.4:cloud", "kimi-k3:cloud"],
      reviewer: ["deepseek-v4-pro:cloud", "kimi-k3:cloud"],
    },
  },
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    keyEnv: "OPENROUTER_API_KEY",
    models: {
      planner: ["z-ai/glm-5.3:free", "google/gemma-4-31b-it:free", "nvidia/nemotron-3-ultra-550b-a55b:free"],
      coder: ["z-ai/glm-5.3:free", "google/gemma-4-31b-it:free", "nvidia/nemotron-3-ultra-550b-a55b:free"],
      reviewer: ["nvidia/nemotron-3-ultra-550b-a55b:free", "google/gemma-4-31b-it:free", "z-ai/glm-5.3:free"],
    },
  },
};

export function provider(env = process.env) {
  const name = env.AGENT_PROVIDER || (env.OLLAMA_API_KEY ? "ollama-cloud" : "openrouter");
  const found = PROVIDERS[name];
  if (!found) throw new Error(`Unknown AGENT_PROVIDER ${name}. Choose one of: ${Object.keys(PROVIDERS).join(", ")}.`);
  return { name, ...found };
}

export function modelsFor(role, env = process.env) {
  const custom = env[`AGENT_MODELS_${role.toUpperCase()}`];
  return custom ? custom.split(",").map((m) => m.trim()).filter(Boolean) : provider(env).models[role];
}
