"use client";

import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { changeUserRole, disableUser, removeUser } from "./actions";

interface UserActionsProps {
  userId: string;
  currentRoleId: string;
}

export function UserActions({ userId }: UserActionsProps) {
  async function handleDisable() {
    const result = await disableUser(userId);
    if ("error" in result) {
      toast.error(result.error);
    } else {
      toast.success("User disabled");
    }
  }

  async function handleRemove() {
    const result = await removeUser(userId);
    if ("error" in result) {
      toast.error(result.error);
    } else {
      toast.success("User removed from workspace");
    }
  }

  async function handleChangeRole() {
    // For now, just toggle between roles - a more complete UI would show a dialog
    const result = await changeUserRole(userId, "");
    if ("error" in result) {
      toast.error(result.error);
    } else {
      toast.success("Role updated");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={handleChangeRole}>
          Change Role
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleDisable}>
          Disable User
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={handleRemove}
          className="text-destructive"
        >
          Remove from Workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
