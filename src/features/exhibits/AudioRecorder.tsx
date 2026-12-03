import { useEffect, useRef, useState } from "react";
import { uploadAudio } from "@/services/media";
import { buttonClass } from "@/components/common/ui";

const MAX_SECONDS = 60;

export interface AudioClip {
  mediaId: string;
  url: string;
}

interface AudioRecorderProps {
  value: AudioClip | null;
  onChange: (value: AudioClip | null) => void;
}

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const candidate of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(candidate)) return candidate;
  }
  return "";
}

export function AudioRecorder({ value, onChange }: AudioRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const ticker = useRef<number | null>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (ticker.current) window.clearInterval(ticker.current);
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function start() {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) {
      setError("この端末では録音できません。");
      return;
    }

    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;

      const mimeType = pickMimeType();
      const instance = mimeType ? new MediaRecorder(media, { mimeType }) : new MediaRecorder(media);
      recorder.current = instance;
      chunks.current = [];

      instance.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.current.push(event.data);
      };

      instance.onstop = async () => {
        media.getTracks().forEach((track) => track.stop());
        if (ticker.current) {
          window.clearInterval(ticker.current);
          ticker.current = null;
        }
        const duration = Date.now() - startedAt.current;
        const blob = new Blob(chunks.current, { type: instance.mimeType || "audio/webm" });
        if (blob.size === 0) {
          setRecording(false);
          return;
        }

        setBusy(true);
        try {
          const uploaded = await uploadAudio(blob, duration);
          onChange({ mediaId: uploaded.mediaId, url: URL.createObjectURL(blob) });
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "音声の保存に失敗しました");
        } finally {
          setBusy(false);
          setRecording(false);
          setSeconds(0);
        }
      };

      startedAt.current = Date.now();
      setSeconds(0);
      setRecording(true);
      instance.start();

      ticker.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt.current) / 1000);
        setSeconds(elapsed);
        if (elapsed >= MAX_SECONDS) {
          instance.stop();
        }
      }, 250);
    } catch {
      setError("マイクの使用が許可されていません。");
    }
  }

  function stop() {
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.stop();
    }
  }

  if (value) {
    return (
      <div className="rounded-xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">録音した声</p>
          <button
            type="button"
            onClick={() => {
              URL.revokeObjectURL(value.url);
              onChange(null);
            }}
            className="text-xs text-ink-soft underline-offset-4 hover:underline"
          >
            削除
          </button>
        </div>
        <audio controls src={value.url} className="mt-3 w-full" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-dashed border-line p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">声を録る</p>
          <p className="mt-0.5 text-xs text-ink-faint">
            {recording ? `${MAX_SECONDS - seconds} 秒まで` : `最大 ${MAX_SECONDS} 秒・任意`}
          </p>
        </div>

        {recording ? (
          <button type="button" onClick={stop} className={`${buttonClass("primary")} bg-clay hover:bg-clay/80`}>
            <span className="size-2 rounded-full bg-white" />
            停止する
          </button>
        ) : (
          <button type="button" onClick={start} disabled={busy} className={buttonClass("secondary")}>
            {busy ? "保存中…" : "録音する"}
          </button>
        )}
      </div>

      {recording ? (
        <p className="mt-3 font-display text-2xl tabular-nums">{formatDuration(seconds)}</p>
      ) : null}

      {error ? <p className="mt-3 text-xs text-clay">{error}</p> : null}
    </div>
  );
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}