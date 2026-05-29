import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TaxonomyManager } from "@/components/taxonomy/taxonomy-manager";
import { ensureDefaultTaxonomies, getTerms } from "./actions";

export default async function TaxonomiesPage() {
  await ensureDefaultTaxonomies();

  const [categories, tags] = await Promise.all([
    getTerms("category"),
    getTerms("tag"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Taxonomies</h1>
        <p className="mt-1 text-muted-foreground">
          Manage categories and tags for your content.
        </p>
      </div>

      <Tabs defaultValue="categories">
        <TabsList>
          <TabsTrigger value="categories">
            Categories ({categories.length})
          </TabsTrigger>
          <TabsTrigger value="tags">Tags ({tags.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="mt-4">
          <TaxonomyManager
            taxonomySlug="category"
            terms={categories.map((t) => ({
              id: t.id,
              name: t.name,
              slug: t.slug,
              parentId: t.parentId,
            }))}
            hierarchical={true}
          />
        </TabsContent>

        <TabsContent value="tags" className="mt-4">
          <TaxonomyManager
            taxonomySlug="tag"
            terms={tags.map((t) => ({
              id: t.id,
              name: t.name,
              slug: t.slug,
              parentId: t.parentId,
            }))}
            hierarchical={false}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
