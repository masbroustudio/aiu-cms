"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, X, Loader2 } from "lucide-react";

interface AiInlineResultProps {
  text: string;
  isStreaming: boolean;
  creditsUsed?: string;
  onAccept: (text: string) => void;
  onReject: () => void;
}

export function AiInlineResult({
  text,
  isStreaming,
  creditsUsed,
  onAccept,
  onReject,
}: AiInlineResultProps) {
  return (
    <Card className="mt-2 p-3 border-primary/20 bg-primary/5">
      <div className="space-y-2">
        {isStreaming && !text && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Generating...</span>
          </div>
        )}

        {text && (
          <div className="text-sm whitespace-pre-wrap">{text}</div>
        )}

        {isStreaming && text && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Streaming...</span>
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <Button
            size="sm"
            variant="default"
            className="h-7 text-xs"
            onClick={() => onAccept(text)}
            disabled={isStreaming || !text}
          >
            <Check className="mr-1 h-3 w-3" />
            Accept
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            onClick={onReject}
          >
            <X className="mr-1 h-3 w-3" />
            Reject
          </Button>
          {creditsUsed && !isStreaming && (
            <Badge variant="secondary" className="ml-auto text-xs">
              {creditsUsed} credits
            </Badge>
          )}
        </div>
      </div>
    </Card>
  );
}
