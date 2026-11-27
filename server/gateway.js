export const models = [
  { id: 'demo-standard', name: 'Demo Standard', credits: 2 },
  { id: 'demo-light', name: 'Demo Light', credits: 1 },
];

export const budgetTimezone = 'America/Detroit';
const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: budgetTimezone, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function budgetPeriods(now = new Date()) {
  const parts = Object.fromEntries(dateFormatter.formatToParts(now).map(({ type, value }) => [type, value]));
  const month = `${parts.year}-${parts.month}`;
  return { day: `${month}-${parts.day}`, month };
}

export function updateProfile(current, input) {
  if (!input || typeof input.instructions !== 'string' || input.instructions.length > 2000) return null;
  const { primaryModel, fallbackModel, dailyCap, monthlyCap, tools } = input;
  if (!models.some(({ id }) => primaryModel === id)
    || (fallbackModel !== null && (!models.some(({ id }) => fallbackModel === id) || fallbackModel === primaryModel))
    || ![dailyCap, monthlyCap].every((cap) => Number.isInteger(cap) && cap >= 0 && cap <= 1_000_000)
    || !Array.isArray(tools) || !tools.every((tool) => current.eligibleTools.includes(tool))) return null;
  return {
    ...current, primaryModel, fallbackModel, dailyCap, monthlyCap,
    instructions: input.instructions.trim(), tools: [...new Set(tools)],
  };
}

export function createGateway({ profiles, spend = () => ({ daily: 0, monthly: 0 }), simulate429Agent = null }) {
  const trace = [];
  const used = new Map();

  function run(agent, action, operation) {
    const profile = profiles.find(({ id }) => id === agent);
    const record = (decision, detail, extra = {}) => trace.push({
      agent, identity: profile?.identity, action, decision, detail, at: new Date().toISOString(), ...extra,
    });
    if (!profile?.tools.includes(action) || typeof operation !== 'function') {
      record('denied', 'The agent profile does not allow this operation.', { reason: 'tool_not_allowed' });
      return;
    }

    if (!used.has(agent)) used.set(agent, { ...spend(agent) });
    const usage = used.get(agent);

    function attempt(modelId, fallback = false) {
      const model = models.find(({ id }) => id === modelId);
      if (!model) {
        record('denied', 'The model is unavailable to this agent.', { reason: 'model_not_allowed', model: modelId });
        return;
      }
      const limit = usage.daily + model.credits > profile.dailyCap ? 'daily'
        : usage.monthly + model.credits > profile.monthlyCap ? 'monthly' : null;
      if (limit) {
        record('denied', `The ${limit} credit cap would be exceeded.`, { reason: 'budget_exceeded', model: model.id, fallback });
        return;
      }
      if (!fallback && simulate429Agent === agent) {
        record('rate_limited', 'Primary model returned a simulated HTTP 429. This attempt used zero credits.', { model: model.id, httpStatus: 429 });
        if (profile.fallbackModel) return attempt(profile.fallbackModel, true);
        record('denied', 'No fallback model is configured.', { reason: 'fallback_unavailable' });
        return;
      }

      const result = operation();
      usage.daily += model.credits;
      usage.monthly += model.credits;
      record('allowed', fallback ? 'Completed on the fallback model.' : 'Completed on the local demo model.', {
        model: model.id, credits: model.credits, fallback,
      });
      return result;
    }

    return attempt(profile.primaryModel);
  }

  return { trace, run };
}
