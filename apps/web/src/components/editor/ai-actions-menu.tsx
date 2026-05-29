"use client";

import { useState, useCallback } from "react";
import type { Editor } from "@tiptap/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  FileSearch,
  FileText,
  Palette,
  Languages,
  CheckCheck,
  PenLine,
} from "lucide-react";
import { AiInlineResult } from "./ai-inline-result";

interface AiActionsMenuProps {
  editor: Editor;
}

interface SkillAction {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const skills: SkillAction[] = [
  { key: "rewrite_seo", label: "Rewrite for SEO", icon: FileSearch },
  { key: "summarize", label: "Summarize", icon: FileText },
  { key: "change_tone", label: "Change Tone", icon: Palette },
  { key: "translate", label: "Translate", icon: Languages },
  { key: "proofread", label: "Proofread", icon: CheckCheck },
  { key: "continue_writing", label: "Continue Writing", icon: PenLine },
];

export function AiActionsMenu({ editor }: AiActionsMenuProps) {
  const [showResult, setShowResult] = useState(false);
  const [resultText, setResultText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [creditsUsed, setCreditsUsed] = useState<string | undefined>(undefined);

  const getSelectedText = useCallback((): string => {
    const { from, to } = editor.state.selection;
    return editor.state.doc.textBetween(from, to, " ");
  }, [editor]);

  const handleSkillClick = useCallback(
    async (skillKey: string) => {
      const selectedText = getSelectedText();
      if (!selectedText && skillKey !== "continue_writing") {
        return;
      }

      setShowResult(true);
      setResultText("");
      setIsStreaming(true);
      setCreditsUsed(undefined);

      try {
        const response = await fetch("/api/ai/skill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            skillKey,
            input: { text: selectedText || editor.getText() },
          }),
        });

        if (!response.ok) {
          const err = await response.json();
          setResultText(`Error: ${err.error || "Request failed"}`);
          setIsStreaming(false);
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          setResultText("Error: No response stream");
          setIsStreaming(false);
          return;
        }

        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          // Parse the data stream format (Vercel AI SDK data stream)
          const lines = chunk.split("\n");
          for (const line of lines) {
            // Text chunks in Vercel AI SDK data stream format: 0:"text"
            if (line.startsWith("0:")) {
              try {
                const text = JSON.parse(line.slice(2));
                accumulated += text;
                setResultText(accumulated);
              } catch {
                // Skip unparseable lines
              }
            }
          }
        }

        setIsStreaming(false);
      } catch {
        setResultText("Error: Failed to connect to AI service");
        setIsStreaming(false);
      }
    },
    [editor, getSelectedText]
  );

  const handleAccept = useCallback(
    (text: string) => {
      const { from, to } = editor.state.selection;
      if (from !== to) {
        editor.chain().focus().deleteRange({ from, to }).insertContentAt(from, text).run();
      } else {
        editor.chain().focus().insertContent(text).run();
      }
      setShowResult(false);
      setResultText("");
    },
    [editor]
  );

  const handleReject = useCallback(() => {
    setShowResult(false);
    setResultText("");
    setCreditsUsed(undefined);
  }, []);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            title="AI Actions"
          >
            <Sparkles className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {skills.map((skill) => (
            <DropdownMenuItem
              key={skill.key}
              onClick={() => handleSkillClick(skill.key)}
            >
              <skill.icon className="mr-2 h-4 w-4" />
              {skill.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {showResult && (
        <AiInlineResult
          text={resultText}
          isStreaming={isStreaming}
          creditsUsed={creditsUsed}
          onAccept={handleAccept}
          onReject={handleReject}
        />
      )}
    </>
  );
}
