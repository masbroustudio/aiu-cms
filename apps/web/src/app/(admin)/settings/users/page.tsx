import Link from "next/link";
import { getWorkspaceUsers, getWorkspaceRoles } from "./actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserActions } from "./user-actions";

export default async function UsersPage() {
  const [users, roles] = await Promise.all([
    getWorkspaceUsers(),
    getWorkspaceRoles(),
  ]);

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">User Management</h1>
          <p className="mt-2 text-muted-foreground">
            Manage workspace members and their roles.
          </p>
        </div>
        <Link href="/settings/users/invite">
          <Button>Invite User</Button>
        </Link>
      </div>

      <div className="mt-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((uw) => (
              <TableRow key={uw.userId}>
                <TableCell className="font-medium">
                  {uw.user.name}
                </TableCell>
                <TableCell>{uw.user.email}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{uw.role.name}</Badge>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      uw.user.status === "active"
                        ? "default"
                        : uw.user.status === "invited"
                          ? "outline"
                          : "destructive"
                    }
                  >
                    {uw.user.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <UserActions
                    userId={uw.userId}
                    currentRoleId={uw.role.id}
                    roles={roles}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
