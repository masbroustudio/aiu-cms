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
import { useAiStream } from "@/hooks/use-ai-stream";

interface AiTagsButtonProps {
  postContent: string;
  onSelect: (tag: string) => void;
}

export function AiTagsButton({ postContent, onSelect }: AiTagsButtonProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const { isLoading, execute } = useAiStream({ url: "/api/ai/skill" });

  const generateTags = async () => {
    setSuggestions([]);

    const result = await execute({
      skillKey: "tags_suggest",
      input: { text: postContent },
    });

    if (result) {
      // Parse comma or line separated tags
      const tags = result
        .split(/[,\n]/)
        .map((t) => t.replace(/^\d+[\.\)]\s*/, "").trim())
        .filter((t) => t.length > 0 && t.length < 50);

      setSuggestions(tags.slice(0, 10));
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
