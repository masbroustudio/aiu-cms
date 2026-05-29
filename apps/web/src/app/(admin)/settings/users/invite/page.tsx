import { getWorkspaceRoles } from "../actions";
import { InviteForm } from "./invite-form";

export default async function InviteUserPage() {
  const roles = await getWorkspaceRoles();

  return (
    <div>
      <h1 className="text-3xl font-bold">Invite User</h1>
      <p className="mt-2 text-muted-foreground">
        Invite a new member to your workspace.
      </p>
      <div className="mt-6 max-w-md">
        <InviteForm roles={roles} />
      </div>
    </div>
  );
}
