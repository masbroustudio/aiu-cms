"use client";

import { useState, useCallback, useRef } from "react";

interface UseAiStreamOptions {
  url: string;
  onChunk?: (accumulated: string) => void;
}

interface UseAiStreamResult {
  text: string;
  isLoading: boolean;
  error: string | null;
  execute: (body: Record<string, unknown>) => Promise<string>;
  reset: () => void;
}

/**
 * Shared hook that encapsulates the streaming fetch + Vercel AI SDK data stream
 * parsing pattern (0:"text" lines). Returns accumulated text and loading state.
 */
export function useAiStream({ url, onChunk }: UseAiStreamOptions): UseAiStreamResult {
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onChunkRef = useRef(onChunk);
  onChunkRef.current = onChunk;

  const reset = useCallback(() => {
    setText("");
    setError(null);
    setIsLoading(false);
  }, []);

  const execute = useCallback(
    async (body: Record<string, unknown>): Promise<string> => {
      setText("");
      setError(null);
      setIsLoading(true);

      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({ error: "Request failed" }));
          const errorMsg = err.error || "Request failed";
          setError(errorMsg);
          setIsLoading(false);
          return "";
        }

        const reader = response.body?.getReader();
        if (!reader) {
          setError("No response stream");
          setIsLoading(false);
          return "";
        }

        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            // Vercel AI SDK data stream format: 0:"text"
            if (line.startsWith("0:")) {
              try {
                const parsed = JSON.parse(line.slice(2));
                accumulated += parsed;
                setText(accumulated);
                onChunkRef.current?.(accumulated);
              } catch {
                // Skip unparseable lines
              }
            }
          }
        }

        setIsLoading(false);
        return accumulated;
      } catch {
        setError("Failed to connect to AI service");
        setIsLoading(false);
        return "";
      }
    },
    [url]
  );

  return { text, isLoading, error, execute, reset };
}
