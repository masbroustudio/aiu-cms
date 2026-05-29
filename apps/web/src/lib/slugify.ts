import GithubSlugger from "github-slugger";

const slugger = new GithubSlugger();

export function slugify(text: string): string {
  slugger.reset();
  return slugger.slug(text);
}
