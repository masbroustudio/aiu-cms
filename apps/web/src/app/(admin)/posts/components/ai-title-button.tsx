"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Sparkles, Loader2 } from "lucide-react";
import { useAiStream } from "@/hooks/use-ai-stream";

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
  const [open, setOpen] = useState(false);
  const { isLoading, execute } = useAiStream({ url: "/api/ai/skill" });

  const generateTitles = async () => {
    setSuggestions([]);

    const result = await execute({
      skillKey: "title_ideas",
      input: { text: currentTitle || excerpt || "" },
    });

    if (result) {
      // Parse line-separated suggestions
      const titles = result
        .split("\n")
        .map((t) => t.replace(/^\d+[\.\)]\s*/, "").trim())
        .filter((t) => t.length > 0);

      setSuggestions(titles.slice(0, 5));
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
