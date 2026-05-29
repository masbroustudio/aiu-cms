import { ContentTypeForm } from "../content-type-form";

export default function NewContentTypePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Create Content Type</h1>
        <p className="text-muted-foreground">
          Define a new custom content type with configurable fields.
        </p>
      </div>
      <ContentTypeForm />
    </div>
  );
}
