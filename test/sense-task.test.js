// SPDX-FileCopyrightText: Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
  buildFallbackResult,
  runSenseTask,
} = require("../scripts/sense-task");

function mockJsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return payload;
    },
    async text() {
      return JSON.stringify(payload);
    },
  };
}

describe("sense-task", () => {
  it("returns remote summarize result when worker succeeds", async () => {
    const result = await runSenseTask({
      task: "summarize",
      input: "hello from remote",
      token: "secret",
      fetchImpl: async (url, options) => {
        assert.equal(url, "http://192.168.11.11:8787/execute");
        assert.equal(options.headers["X-Sense-Worker-Token"], "secret");
        return mockJsonResponse(200, {
          status: "ok",
          result: "Sense summary: hello from remote",
          meta: { node: "sense" },
        });
      },
    });

    assert.equal(result.mode, "remote");
    assert.equal(result.result, "Sense summary: hello from remote");
  });

  it("returns remote analyze result when worker succeeds", async () => {
    const result = await runSenseTask({
      task: "analyze_text",
      input: "Alpha. Beta. Gamma.",
      fetchImpl: async () =>
        mockJsonResponse(200, {
          status: "ok",
          result: JSON.stringify({
            summary: "Alpha. Beta. Gamma.",
            key_points: ["Alpha", "Beta", "Gamma"],
            suggested_next_action: "Keep going.",
          }),
          meta: { node: "sense" },
        }),
    });

    const parsed = JSON.parse(result.result);
    assert.equal(result.mode, "remote");
    assert.equal(parsed.key_points.length, 3);
  });

  it("does not fallback on unauthorized", async () => {
    await assert.rejects(
      runSenseTask({
        task: "summarize",
        input: "blocked",
        fetchImpl: async () => mockJsonResponse(401, { status: "error", error: "unauthorized" }),
      }),
      /unauthorized/i,
    );
  });

  it("falls back for summarize when worker is unavailable", async () => {
    const result = await runSenseTask({
      task: "summarize",
      input: "Fallback summary check",
      fetchImpl: async () => {
        throw new Error("connect ECONNREFUSED");
      },
    });

    assert.equal(result.mode, "fallback");
    assert.equal(result.result, buildFallbackResult("summarize", "Fallback summary check"));
  });

  it("falls back for generate_draft when worker is unavailable", async () => {
    const result = await runSenseTask({
      task: "generate_draft",
      input: "Draft this note",
      fetchImpl: async () => mockJsonResponse(503, { status: "error", error: "unavailable" }),
    });

    assert.equal(result.mode, "fallback");
    assert.match(result.result, /^Draft \(neutral\):/);
  });

  it("falls back for analyze_text when worker is unavailable", async () => {
    const result = await runSenseTask({
      task: "analyze_text",
      input: "One. Two. Three.",
      fetchImpl: async () => mockJsonResponse(502, { status: "error", error: "bad_gateway" }),
    });

    assert.equal(result.mode, "fallback");
    const parsed = JSON.parse(result.result);
    assert.deepEqual(parsed.key_points, ["One", "Two", "Three"]);
  });
});
