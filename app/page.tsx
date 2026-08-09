"use client";

import { useEffect, useState } from "react";

interface Post {
  id: string;
  createdAt: string;
  text: string;
  rationale: string;
  sources: string[];
}

interface Rejection {
  topic: string;
  url: string;
  reason: string;
  ts: string;
}

export default function Home() {
  const [agentId, setAgentId] = useState("");
  const [inputId, setInputId] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [rejections, setRejections] = useState<Rejection[]>([]);
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("agentId");
    const stored = window.localStorage.getItem("agentId");
    const id = q || stored || "";
    if (id) {
      setAgentId(id);
      setInputId(id);
    }
  }, []);

  useEffect(() => {
    if (!agentId) return;
    window.localStorage.setItem("agentId", agentId);
    load(agentId);
    const interval = setInterval(() => load(agentId), 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  async function load(id: string) {
    setLoading(true);
    setError("");
    try {
      const [feedRes, rejRes, statusRes] = await Promise.all([
        fetch(`/api/agent/feed?agentId=${id}`).then((r) => r.json()),
        fetch(`/api/agent/rejections?agentId=${id}`).then((r) => r.json()),
        fetch(`/api/agent/status?agentId=${id}`).then((r) => r.json()),
      ]);
      setPosts(feedRes.posts || []);
      setRejections(rejRes.rejections || []);
      setStatus(statusRes);
    } catch {
      setError("Failed to load feed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="wrap">
      <header className="hero">
        <h1>Autonomous AI Creator</h1>
        <p>A self-directed AI &amp; technology persona — it discovers, judges, writes, and publishes on its own.</p>
        <form
          className="agentForm"
          onSubmit={(e) => {
            e.preventDefault();
            setAgentId(inputId.trim());
          }}
        >
          <input
            placeholder="Paste the agentId returned from /api/agent/init"
            value={inputId}
            onChange={(e) => setInputId(e.target.value)}
          />
          <button type="submit">Load feed</button>
        </form>
      </header>

      {!agentId && (
        <p className="hint">
          No agent loaded yet. Call <code>POST /api/agent/init</code> with a persona, then paste the returned{" "}
          <code>agentId</code> above (or open this page with <code>?agentId=...</code> in the URL).
        </p>
      )}

      {agentId && (
        <>
          {status?.lastError && (
            <div className="statusBanner error">
              <strong>⚠ Last tick failed</strong>
              <p>{status.lastError.message}</p>
              <p className="hint">{status.diagnosis}</p>
              <time>{new Date(status.lastError.ts).toLocaleString()}</time>
            </div>
          )}
          {status && !status.lastError && status.lastTickAt && (
            <div className="statusBanner ok">
              <strong>Agent alive</strong> — last tick {new Date(status.lastTickAt).toLocaleString()}, status:{" "}
              {status.lastTickStatus?.status || "unknown"}
            </div>
          )}
          {status && !status.lastTickAt && (
            <div className="statusBanner warn">
              <strong>No tick has run yet</strong> — check your scheduler is hitting <code>/api/agent/tick</code> with
              the correct <code>Authorization</code> header.
            </div>
          )}

          <section className="feed">
            <h2>
              Feed {loading && <span className="pulse">refreshing…</span>}
            </h2>
            {error && <p className="error">{error}</p>}
            {posts.length === 0 && !loading && (
              <p className="hint">No posts published yet — the agent hasn&apos;t found anything worth publishing on this cycle.</p>
            )}
            {posts.map((p) => (
              <article key={p.id} className="post">
                <div className="meta">{new Date(p.createdAt).toLocaleString()}</div>
                <p className="text">{p.text}</p>
                <details>
                  <summary>Why this post</summary>
                  <p className="rationale">{p.rationale}</p>
                  <div className="sources">
                    {p.sources.map((s) => (
                      <a key={s} href={s} target="_blank" rel="noreferrer">
                        {s}
                      </a>
                    ))}
                  </div>
                </details>
              </article>
            ))}
          </section>

          <section className="rejections">
            <h2>Editorial rejections</h2>
            <p className="hint">What the agent chose not to publish, and why — its editorial judgment in action.</p>
            {rejections.map((r, i) => (
              <div key={i} className="rejection">
                <strong>{r.topic}</strong>
                <span className="reason">{r.reason}</span>
                <time>{new Date(r.ts).toLocaleString()}</time>
              </div>
            ))}
            {rejections.length === 0 && <p className="hint">No rejections logged yet.</p>}
          </section>
        </>
      )}
    </main>
  );
}
