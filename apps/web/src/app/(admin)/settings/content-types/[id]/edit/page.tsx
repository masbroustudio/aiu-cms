import { notFound } from "next/navigation";
import { getContentType } from "../../actions";
import { ContentTypeForm } from "../../content-type-form";
import type { FieldDefinition } from "../../actions";

interface EditContentTypePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditContentTypePage({ params }: EditContentTypePageProps) {
  const { id } = await params;
  const contentType = await getContentType(id);

  if (!contentType) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Edit Content Type</h1>
        <p className="text-muted-foreground">
          Update the content type definition and its fields.
        </p>
      </div>
      <ContentTypeForm
        contentType={{
          id: contentType.id,
          name: contentType.name,
          slug: contentType.slug,
          description: contentType.description,
          fields: (contentType.fields as unknown as FieldDefinition[]) || [],
          icon: contentType.icon,
        }}
      />
    </div>
  );
}
