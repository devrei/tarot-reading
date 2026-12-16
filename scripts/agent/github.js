// The few GitHub REST calls the agents need, with the workflow's token.

const API = "https://api.github.com";

export function github({ token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY } = {}) {
  if (!repo) throw new Error("GITHUB_REPOSITORY is not set (owner/name).");

  async function call(method, path, body) {
    const res = await fetch(`${API}/repos/${repo}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body && JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`GitHub ${method} ${path}: ${res.status} ${await res.text()}`);
    return res.status === 204 ? null : res.json();
  }

  return {
    issue: (n) => call("GET", `/issues/${n}`),
    comments: (n) => call("GET", `/issues/${n}/comments?per_page=100`),
    comment: (n, body) => call("POST", `/issues/${n}/comments`, { body }),
    addLabels: (n, labels) => call("POST", `/issues/${n}/labels`, { labels }),
    removeLabel: (n, label) => call("DELETE", `/issues/${n}/labels/${encodeURIComponent(label)}`).catch(() => null),
    openPullRequest: ({ title, body, head, base = "main", draft = false }) => call("POST", "/pulls", { title, body, head, base, draft }),
    findPullRequest: async (head) => {
      const owner = repo.split("/")[0];
      const list = await call("GET", `/pulls?state=open&head=${owner}:${encodeURIComponent(head)}`);
      return list[0] ?? null;
    },
  };
}
