"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { ErrorNote, PageHeader, Panel } from "@/components/admin/ui";

type Settings = Record<string, unknown>;

const FIELDS: { key: string; label: string; type: "text" | "number" | "boolean" }[] = [
  { key: "siteName", label: "Site name", type: "text" },
  { key: "tagline", label: "Tagline", type: "text" },
  { key: "posterCdn", label: "Poster CDN (optional)", type: "text" },
  { key: "commentsEnabled", label: "Comments enabled", type: "boolean" },
  { key: "registrationOpen", label: "Registration open", type: "boolean" },
  { key: "adultEnabled", label: "18+ section enabled", type: "boolean" },
  { key: "autoPublish", label: "Auto-publish imported titles", type: "boolean" },
  { key: "importIntervalMinutes", label: "Import interval (min)", type: "number" },
  { key: "healthCheckIntervalMinutes", label: "Health check interval (min)", type: "number" },
  { key: "deadlinkIntervalMinutes", label: "Dead link scan interval (min)", type: "number" }
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setSettings(await api<Settings>("/api/admin/settings"));
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      await api("/api/admin/settings", { method: "PATCH", body: JSON.stringify(settings) });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle="Runtime configuration. Changes apply instantly." />
      <ErrorNote message={error} />

      <Panel>
        {!settings ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="skeleton h-10 rounded-lg" />
            ))}
          </div>
        ) : (
          <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
            {FIELDS.map((field) => (
              <div key={field.key}>
                <label htmlFor={field.key} className="label">
                  {field.label}
                </label>
                {field.type === "boolean" ? (
                  <label className="flex h-10 items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-[12px] text-white/70">
                    <input
                      id={field.key}
                      type="checkbox"
                      checked={Boolean(settings[field.key])}
                      onChange={(event) =>
                        setSettings({ ...settings, [field.key]: event.target.checked })
                      }
                    />
                    {Boolean(settings[field.key]) ? "On" : "Off"}
                  </label>
                ) : (
                  <input
                    id={field.key}
                    type={field.type}
                    className="field"
                    value={String(settings[field.key] ?? "")}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        [field.key]: field.type === "number" ? Number(event.target.value) : event.target.value
                      })
                    }
                  />
                )}
              </div>
            ))}

            <div className="flex items-center gap-3 sm:col-span-2">
              <button type="submit" disabled={busy} className="btn btn-primary">
                {busy ? "Saving…" : "Save settings"}
              </button>
              {saved ? <span className="text-[12px] text-emerald-400">Saved ✓</span> : null}
            </div>
          </form>
        )}
      </Panel>
    </div>
  );
}
