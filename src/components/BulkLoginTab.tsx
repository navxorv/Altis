import { useEffect, useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { api } from "../api";
import { toast } from "../toast";
import type { AccountView } from "../types";
import { Button } from "./ui/button";
import { Textarea } from "./ui/input";

export default function BulkLoginTab({
  onAdded,
  onClose,
}: {
  onAdded: (a: AccountView) => void;
  onClose: () => void;
}) {
  type Credential = { username: string; password: string };
  type LoginStatus =
    | "opening"
    | "logging in"
    | "succeeded"
    | "skipped"
    | "failed"
    | "cancelled";
  type LoginJob = {
    credential: Credential;
    label?: string;
    skipRequested: boolean;
    status: LoginStatus;
  };
  const [text, setText] = useState("");
  const [running, setRunning] = useState(false);
  const [current, setCurrent] = useState("");
  const [retryItems, setRetryItems] = useState<Credential[]>([]);
  const [progress, setProgress] = useState({
    succeeded: 0,
    skipped: 0,
    failed: 0,
    total: 0,
  });
  const [jobs, setJobs] = useState<{ username: string; status: LoginStatus }[]>(
    [],
  );
  const jobsRef = useRef<LoginJob[]>([]);
  const runActiveRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const mountedRef = useRef(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelRequestedRef.current = true;
      for (const job of jobsRef.current) {
        if (job.label) api.closeBulkLoginWindow(job.label).catch(() => {});
      }
    };
  }, []);

  function parseCredentials(value: string): Credential[] {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .flatMap((line) => {
        const separator = line.indexOf(":");
        if (separator <= 0) return [];
        const username = line.slice(0, separator).trim();
        const password = line.slice(separator + 1).trim();
        return username && password ? [{ username, password }] : [];
      });
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file
      .text()
      .then((content) => {
        if (!mountedRef.current || runActiveRef.current) return;
        setText((prev) =>
          prev.trim() ? `${prev.trim()}\n${content}` : content,
        );
        toast(`Loaded ${file.name}`);
      })
      .catch(() => {
        if (mountedRef.current)
          toast("Could not read the selected file", "err");
      });
    e.target.value = "";
  }

  function updateJobs() {
    if (!mountedRef.current) return;
    setJobs(
      jobsRef.current.map(({ credential, status }) => ({
        username: credential.username,
        status,
      })),
    );
  }

  async function closeLogin(job: LoginJob) {
    if (!job.label) return;
    try {
      await api.closeBulkLoginWindow(job.label);
    } catch {
      /* window may already be gone */
    }
  }

  async function runJob(job: LoginJob, index: number) {
    let outcome: LoginStatus = "failed";
    try {
      if (cancelRequestedRef.current) {
        outcome = "cancelled";
        return;
      }
      // Let WebView2 finish creating the previous profile before starting the
      // next one. All jobs still launch in this run; staggering avoids a cold
      // startup burst that causes later windows to miss Roblox hydration.
      await new Promise((resolve) =>
        setTimeout(resolve, 650 + (index % 4) * 250),
      );
      if (cancelRequestedRef.current) {
        outcome = "cancelled";
        return;
      }
      job.label = await api.openBulkLoginWindow(
        job.credential.username,
        job.credential.password,
      );
      job.status = "logging in";
      updateJobs();
      while (!cancelRequestedRef.current && !job.skipRequested) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        if (cancelRequestedRef.current || job.skipRequested) break;
        const result = await api.pollBulkLogin(
          job.label,
          job.credential.username,
          job.credential.password,
        );
        if (result.status === "success" && result.account) {
          outcome = "succeeded";
          onAdded(result.account);
          return;
        }
        if (result.status === "closed") {
          outcome = cancelRequestedRef.current
            ? "cancelled"
            : job.skipRequested
              ? "skipped"
              : "failed";
          return;
        }
      }
      outcome = cancelRequestedRef.current ? "cancelled" : "skipped";
    } catch {
      if (outcome !== "succeeded") {
        outcome = cancelRequestedRef.current
          ? "cancelled"
          : job.skipRequested
            ? "skipped"
            : "failed";
      }
    } finally {
      await closeLogin(job);
      job.status = outcome;
      updateJobs();
      if (outcome === "succeeded" || !mountedRef.current)
        job.credential.password = "";
      if (
        mountedRef.current &&
        (outcome === "succeeded" ||
          outcome === "skipped" ||
          outcome === "failed")
      ) {
        const result = outcome;
        setProgress((p) => ({ ...p, [result]: p[result] + 1 }));
      }
    }
  }

  async function runQueue(items: Credential[] = parseCredentials(text)) {
    if (!items.length || runActiveRef.current) return;
    runActiveRef.current = true;
    cancelRequestedRef.current = false;
    setProgress({ succeeded: 0, skipped: 0, failed: 0, total: items.length });
    setRunning(true);
    setText("");
    setRetryItems([]);
    jobsRef.current = items.map((credential) => ({
      credential,
      skipRequested: false,
      status: "opening",
    }));
    updateJobs();
    setCurrent(`Opening ${items.length} login windows...`);

    try {
      await Promise.all(
        jobsRef.current.map((job, index) => runJob(job, index)),
      );
    } finally {
      if (mountedRef.current) {
        setCurrent(
          cancelRequestedRef.current
            ? "Login cancelled"
            : "Bulk login complete",
        );
        setRetryItems(
          jobsRef.current
            .filter((job) => job.status !== "succeeded")
            .map((job) => job.credential),
        );
        setRunning(false);
      }
      // Completed credentials are no longer needed by the workers.
      jobsRef.current = [];
      runActiveRef.current = false;
    }
  }

  async function skip(index: number) {
    const job = jobsRef.current[index];
    if (!job || (job.status !== "opening" && job.status !== "logging in"))
      return;
    job.skipRequested = true;
    await closeLogin(job);
  }

  async function cancelQueue() {
    cancelRequestedRef.current = true;
    await Promise.all(jobsRef.current.map(closeLogin));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-main">
          User:pass per line
        </label>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.csv,.log"
          onChange={onFile}
          className="hidden"
        />
        <Button
          variant="outline"
          size="xs"
          onClick={() => fileRef.current?.click()}
          disabled={running}
        >
          <FileUp className="h-3 w-3" /> Import .txt
        </Button>
      </div>
      <Textarea
        autoFocus
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={running}
        placeholder={"username:password\nanother_user:password"}
        className="h-36 resize-none font-mono"
      />
      {current && (
        <div className="rounded-lg border border-line bg-panel px-3 py-2 text-xs text-main">
          {running
            ? `Logging in ${jobs.filter((job) => job.status === "opening" || job.status === "logging in").length}/${progress.total} accounts`
            : current}
        </div>
      )}
      {jobs.length > 0 && (
        <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-line bg-panel p-2">
          {jobs.map((job, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-2 px-1 py-1 text-xs"
            >
              <span className="min-w-0 truncate text-main">
                @{job.username}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={
                    job.status === "succeeded"
                      ? "text-good"
                      : job.status === "failed"
                        ? "text-bad"
                        : "text-dim"
                  }
                >
                  {job.status}
                </span>
                {running &&
                  (job.status === "opening" || job.status === "logging in") && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => skip(index)}
                    >
                      Skip
                    </Button>
                  )}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-3 text-xs text-dim">
        <span>
          Succeeded <b className="text-good">{progress.succeeded}</b>
        </span>
        <span>
          Skipped <b className="text-warn">{progress.skipped}</b>
        </span>
        <span>
          Failed <b className="text-bad">{progress.failed}</b>
        </span>
      </div>
      <p className="text-xs leading-relaxed text-dim">
        Every account launches in its own isolated window. A short stagger keeps
        Roblox from rate-limiting the cold WebView2 startup. Complete CAPTCHA or
        2-step verification manually in the relevant window if requested.
      </p>
      <div className="flex justify-end gap-2 pt-1">
        {!running && (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )}
        {!running && retryItems.length > 0 && (
          <Button variant="outline" onClick={() => runQueue(retryItems)}>
            Retry remaining ({retryItems.length})
          </Button>
        )}
        {running ? (
          <Button variant="destructive" onClick={cancelQueue}>
            Cancel all
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={() => runQueue()}
            disabled={parseCredentials(text).length === 0}
          >
            Open all accounts
          </Button>
        )}
      </div>
    </div>
  );
}
