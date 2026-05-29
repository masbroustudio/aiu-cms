"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { changeUserRole, disableUser, removeUser } from "./actions";

interface Role {
  id: string;
  name: string;
}

interface UserActionsProps {
  userId: string;
  currentRoleId: string;
  roles: Role[];
}

export function UserActions({ userId, currentRoleId, roles }: UserActionsProps) {
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState(currentRoleId);
  const [loading, setLoading] = useState(false);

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
    if (!selectedRoleId || selectedRoleId === currentRoleId) {
      setRoleDialogOpen(false);
      return;
    }
    setLoading(true);
    const result = await changeUserRole(userId, selectedRoleId);
    setLoading(false);
    if ("error" in result) {
      toast.error(result.error);
    } else {
      toast.success("Role updated");
      setRoleDialogOpen(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setRoleDialogOpen(true)}>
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

      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change User Role</DialogTitle>
            <DialogDescription>
              Select the new role to assign to this user.
            </DialogDescription>
          </DialogHeader>
          <Select value={selectedRoleId} onValueChange={setSelectedRoleId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a role" />
            </SelectTrigger>
            <SelectContent>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRoleDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleChangeRole} disabled={loading}>
              {loading ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
