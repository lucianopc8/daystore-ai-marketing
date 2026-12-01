"use client";
import { api, notifyChange } from "./api";

export type RunResult = { ran: number; done: { automationId: string; summary: string }[]; failed: { automationId: string; error: string }[] };

export async function runAutomations() {
  const r = await api<RunResult>("/api/automations/run", { method: "POST" });
  ["tasks", "campaigns", "calendar", "saved_contents", "automation_runs"].forEach(notifyChange);
  return r;
}
