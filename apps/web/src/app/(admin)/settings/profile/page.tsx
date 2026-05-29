import { getProfile } from "./actions";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const profile = await getProfile();

  return (
    <div>
      <h1 className="text-3xl font-bold">Profile</h1>
      <p className="mt-2 text-muted-foreground">
        Manage your personal information and password.
      </p>
      <div className="mt-6 max-w-lg space-y-6">
        <ProfileForm profile={profile} />
      </div>
    </div>
  );
}
