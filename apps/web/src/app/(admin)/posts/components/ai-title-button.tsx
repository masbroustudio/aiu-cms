"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Sparkles, Loader2 } from "lucide-react";

interface AiTitleButtonProps {
  currentTitle: string;
  excerpt?: string;
  onSelect: (title: string) => void;
}

export function AiTitleButton({
  currentTitle,
  excerpt,
  onSelect,
}: AiTitleButtonProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const generateTitles = async () => {
    setIsLoading(true);
    setSuggestions([]);

    try {
      const response = await fetch("/api/ai/skill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skillKey: "title_ideas",
          input: { text: currentTitle || excerpt || "" },
        }),
      });

      if (!response.ok) {
        setIsLoading(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setIsLoading(false);
        return;
      }

      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.startsWith("0:")) {
            try {
              const text = JSON.parse(line.slice(2));
              accumulated += text;
            } catch {
              // skip
            }
          }
        }
      }

      // Parse line-separated suggestions
      const titles = accumulated
        .split("\n")
        .map((t) => t.replace(/^\d+[\.\)]\s*/, "").trim())
        .filter((t) => t.length > 0);

      setSuggestions(titles.slice(0, 5));
      setIsLoading(false);
    } catch {
      setIsLoading(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          title="AI Title Ideas"
          onClick={() => {
            if (!open) generateTitles();
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <div className="space-y-2">
          <p className="text-sm font-medium">Title Ideas</p>
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
              <Loader2 className="h-3 w-3 animate-spin" />
              Generating...
            </div>
          )}
          {suggestions.length > 0 && (
            <div className="space-y-1">
              {suggestions.map((title, idx) => (
                <Button
                  key={idx}
                  variant="ghost"
                  className="w-full justify-start text-left text-sm h-auto py-2 px-2"
                  onClick={() => {
                    onSelect(title);
                    setOpen(false);
                  }}
                >
                  {title}
                </Button>
              ))}
            </div>
          )}
          {!isLoading && suggestions.length === 0 && (
            <p className="text-sm text-muted-foreground py-2">
              Click to generate title suggestions
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
