"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Sparkles, Loader2 } from "lucide-react";

interface AiTagsButtonProps {
  postContent: string;
  onSelect: (tag: string) => void;
}

export function AiTagsButton({ postContent, onSelect }: AiTagsButtonProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const generateTags = async () => {
    setIsLoading(true);
    setSuggestions([]);

    try {
      const response = await fetch("/api/ai/skill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skillKey: "tags_suggest",
          input: { text: postContent },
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

      // Parse comma or line separated tags
      const tags = accumulated
        .split(/[,\n]/)
        .map((t) => t.replace(/^\d+[\.\)]\s*/, "").trim())
        .filter((t) => t.length > 0 && t.length < 50);

      setSuggestions(tags.slice(0, 10));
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
          title="AI Tag Suggestions"
          onClick={() => {
            if (!open) generateTags();
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <div className="space-y-2">
          <p className="text-sm font-medium">Suggested Tags</p>
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
              <Loader2 className="h-3 w-3 animate-spin" />
              Generating...
            </div>
          )}
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {suggestions.map((tag, idx) => (
                <Badge
                  key={idx}
                  variant="secondary"
                  className="cursor-pointer hover:bg-primary hover:text-primary-foreground"
                  onClick={() => onSelect(tag)}
                >
                  {tag}
                </Badge>
              ))}
            </div>
          )}
          {!isLoading && suggestions.length === 0 && (
            <p className="text-sm text-muted-foreground py-2">
              Click to generate tag suggestions
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
