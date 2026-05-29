"use client";

import { Button } from "@/components/ui/button";
import { MessageSquare, Sparkles } from "lucide-react";

interface ChatToggleButtonProps {
  onClick: () => void;
}

export function ChatToggleButton({ onClick }: ChatToggleButtonProps) {
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      className="relative h-8 w-8"
      title="AI Assistant"
    >
      <MessageSquare className="h-4 w-4" />
      <Sparkles className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 text-primary" />
    </Button>
  );
}
