#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const DEFAULT_SENSE_WORKER_URL = process.env.SENSE_WORKER_URL || "http://192.168.11.11:8787";
const DEFAULT_TIMEOUT_MS = Number(process.env.SENSE_WORKER_TIMEOUT_MS || 8000);

function normalizeInput(text) {
  return String(text || "").trim().replace(/\s+/g, " ");
}

function truncateWords(text, limit) {
  const words = normalizeInput(text).split(" ").filter(Boolean);
  return words.slice(0, limit).join(" ");
}

function buildKeyPoints(text) {
  const normalized = normalizeInput(text);
  if (!normalized) {
    return ["No input provided."];
  }

  const sentences = normalized
    .replace(/!/g, ".")
    .replace(/\?/g, ".")
    .split(".")
    .map((part) => part.trim())
    .filter(Boolean);

  if (sentences.length > 0) {
    return sentences.slice(0, 3);
  }

  return normalized
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 3);
}

function buildSummary(text) {
  return text ? `Sense summary: ${text.slice(0, 200)}` : "Sense summary: (empty input)";
}

function buildDraft(text, params = {}) {
  const tone = String(params.tone || "neutral").trim() || "neutral";
  return `Draft (${tone}):\n\n${text || "(empty input)"}`.slice(0, 420);
}

function buildAnalysis(text, params = {}) {
  return JSON.stringify({
    summary: truncateWords(text, 30) || "(empty input)",
    key_points: buildKeyPoints(text),
    suggested_next_action: text
      ? "Ask Sense to expand the strongest key point into a concrete next-step draft."
      : "Provide source text before requesting analysis.",
    analysis_style: String(params.style || "default").trim() || "default",
  });
}

function buildHeavyTaskEntry(text, params = {}) {
  return JSON.stringify({
    status: "accepted",
    entrypoint: "heavy_task",
    task_name: String(params.task_name || "heavy_task").trim() || "heavy_task",
    scope: String(params.scope || "gpu").trim() || "gpu",
    request_summary: truncateWords(text, 24) || "(empty input)",
    next_step: "Attach a dedicated heavy-task handler when GPU or long-running execution is ready.",
  });
}

function buildFallbackResult(task, input, params = {}) {
  const normalized = normalizeInput(input);
  if (task === "summarize") {
    return buildSummary(normalized);
  }
  if (task === "generate_draft") {
    return buildDraft(normalized, params);
  }
  if (task === "analyze_text") {
    return buildAnalysis(normalized, params);
  }
  if (task === "heavy_task" || task.startsWith("heavy_") || task.startsWith("gpu_")) {
    return buildHeavyTaskEntry(normalized, { ...params, task_name: params.task_name || task });
  }
  return `Sense fallback handled task='${task}' with ${normalized.length} normalized input characters.`;
}

async function readInput(args, stdin = process.stdin) {
  if (args.length > 0) {
    return args.join(" ");
  }
  if (stdin.isTTY) {
    return "";
  }

  const chunks = [];
  for await (const chunk of stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function executeRemote({
  workerUrl = DEFAULT_SENSE_WORKER_URL,
  token = process.env.SENSE_WORKER_TOKEN,
  task,
  input,
  params = {},
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers["X-Sense-Worker-Token"] = token;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(`${workerUrl}/execute`, {
      method: "POST",
      headers,
      body: JSON.stringify({ task, input, params }),
      signal: controller.signal,
    });

    if (response.status === 401) {
      const body = await response.text();
      const error = new Error(body || "Sense worker unauthorized");
      error.code = "UNAUTHORIZED";
      throw error;
    }

    if (!response.ok) {
      const body = await response.text();
      const error = new Error(body || `Sense worker returned ${response.status}`);
      error.code = "REMOTE_UNAVAILABLE";
      throw error;
    }

    return response.json();
  } catch (error) {
    if (error && error.code === "UNAUTHORIZED") {
      throw error;
    }
    const remoteError = new Error(error?.message || "Sense worker unavailable");
    remoteError.code = "REMOTE_UNAVAILABLE";
    throw remoteError;
  } finally {
    clearTimeout(timeout);
  }
}

async function runSenseTask({
  task,
  input,
  params = {},
  workerUrl = DEFAULT_SENSE_WORKER_URL,
  token = process.env.SENSE_WORKER_TOKEN,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  try {
    const payload = await executeRemote({ workerUrl, token, task, input, params, fetchImpl, timeoutMs });
    return { mode: "remote", result: payload.result, meta: payload.meta || {} };
  } catch (error) {
    if (error.code === "UNAUTHORIZED") {
      throw error;
    }
    return {
      mode: "fallback",
      result: buildFallbackResult(task, input, params),
      meta: { node: "local-fallback" },
    };
  }
}

async function main() {
  const [task, ...rest] = process.argv.slice(2);
  if (!task) {
    console.error("Usage: node scripts/sense-task.js <task> [input text]");
    process.exit(1);
  }

  const input = await readInput(rest);

  try {
    const outcome = await runSenseTask({ task, input });
    if (outcome.mode === "fallback") {
      console.error("Sense worker unavailable, using local fallback.");
    }
    process.stdout.write(`${outcome.result}\n`);
  } catch (error) {
    console.error(`Sense worker unauthorized for task '${task}'.`);
    if (error?.message) {
      console.error(error.message);
    }
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error?.message || String(error));
    process.exit(1);
  });
}

module.exports = {
  buildAnalysis,
  buildDraft,
  buildFallbackResult,
  buildHeavyTaskEntry,
  buildSummary,
  executeRemote,
  normalizeInput,
  readInput,
  runSenseTask,
};
