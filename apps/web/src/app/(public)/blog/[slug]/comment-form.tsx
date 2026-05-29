"use client";

import { useState } from "react";
import { submitComment } from "./actions";

export function CommentForm({ postId }: { postId: string }) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");

    const form = e.currentTarget;
    const formData = new FormData(form);

    const data = {
      postId,
      authorName: formData.get("authorName") as string,
      authorEmail: formData.get("authorEmail") as string,
      body: formData.get("body") as string,
      parentId: (formData.get("parentId") as string) || undefined,
    };

    const result = await submitComment(data);

    if (result.success) {
      setStatus("success");
      form.reset();
    } else {
      setStatus("error");
      setErrorMessage(result.error || "Failed to submit comment.");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-md border border-green-200 bg-green-50 p-4 dark:border-green-900 dark:bg-green-950">
        <p className="text-sm text-green-800 dark:text-green-200">
          Your comment has been submitted and is awaiting moderation.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h3 className="mb-4 text-lg font-semibold">Leave a Comment</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="authorName"
              className="mb-1 block text-sm font-medium"
            >
              Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="authorName"
              name="authorName"
              required
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              placeholder="Your name"
            />
          </div>
          <div>
            <label
              htmlFor="authorEmail"
              className="mb-1 block text-sm font-medium"
            >
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              id="authorEmail"
              name="authorEmail"
              required
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              placeholder="your@email.com"
            />
          </div>
        </div>
        <div>
          <label htmlFor="body" className="mb-1 block text-sm font-medium">
            Comment <span className="text-red-500">*</span>
          </label>
          <textarea
            id="body"
            name="body"
            required
            rows={4}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            placeholder="Write your comment..."
          />
        </div>

        {status === "error" && (
          <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>
        )}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {status === "submitting" ? "Submitting..." : "Submit Comment"}
        </button>
      </form>
    </div>
  );
}
