"use client";

import { useState } from "react";
import { ChatToggleButton } from "./chat-toggle-button";
import { ChatPanel } from "./chat-panel";

export function AdminAiWrapper() {
  const [chatOpen, setChatOpen] = useState(false);

  return (
    <>
      <ChatToggleButton onClick={() => setChatOpen(true)} />
      <ChatPanel open={chatOpen} onOpenChange={setChatOpen} />
    </>
  );
}
