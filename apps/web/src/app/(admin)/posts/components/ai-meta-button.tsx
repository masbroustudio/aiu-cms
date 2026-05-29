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

interface AiMetaButtonProps {
  postContent: string;
  onSelect: (description: string) => void;
}

export function AiMetaButton({ postContent, onSelect }: AiMetaButtonProps) {
  const [open, setOpen] = useState(false);
  const { text: result, isLoading, execute } = useAiStream({ url: "/api/ai/skill" });

  const generateMeta = async () => {
    await execute({
      skillKey: "meta_description",
      input: { text: postContent },
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          title="AI Meta Description"
          onClick={() => {
            if (!open) generateMeta();
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <div className="space-y-2">
          <p className="text-sm font-medium">Meta Description</p>
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
              <Loader2 className="h-3 w-3 animate-spin" />
              Generating...
            </div>
          )}
          {result && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{result}</p>
              <Button
                size="sm"
                onClick={() => {
                  onSelect(result);
                  setOpen(false);
                }}
                disabled={isLoading}
              >
                Use this
              </Button>
            </div>
          )}
          {!isLoading && !result && (
            <p className="text-sm text-muted-foreground py-2">
              Click to generate meta description
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
