import { getSettings } from "./actions";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const settings = await getSettings();

  return (
    <div>
      <h1 className="text-3xl font-bold">General Settings</h1>
      <p className="mt-2 text-muted-foreground">
        Configure your workspace settings.
      </p>
      <div className="mt-6">
        <SettingsForm initialSettings={settings} />
      </div>
    </div>
  );
}
