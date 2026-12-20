"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

/** Federation news/article editor (trilingual). */
export default function AdminContentPage() {
  const utils = trpc.useUtils();
  const posts = trpc.content.adminListPosts.useQuery();
  const [open, setOpen] = useState(false);

  const create = trpc.content.upsertPost.useMutation({
    onSuccess: () => {
      toast.success("Post saved");
      setOpen(false);
      utils.content.adminListPosts.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const [f, setF] = useState({
    status: "PUBLISHED" as "DRAFT" | "PUBLISHED",
    titleFr: "", bodyFr: "",
    titleAr: "", bodyAr: "",
    titleEn: "", bodyEn: "",
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-frmjj-green">News & Articles</h1>
        <Button onClick={() => setOpen((v) => !v)}>{open ? "Close" : "New post"}</Button>
      </div>

      {open && (
        <Card>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const translations = [
                  { locale: "FR" as const, title: f.titleFr, body: f.bodyFr },
                  { locale: "AR" as const, title: f.titleAr, body: f.bodyAr },
                  { locale: "EN" as const, title: f.titleEn, body: f.bodyEn },
                ].filter((tr) => tr.title.trim());
                if (translations.length === 0) return toast.error("Add at least one language");
                create.mutate({ status: f.status, translations });
              }}
            >
              {(["Fr", "Ar", "En"] as const).map((suf) => (
                <div key={suf} className="rounded border p-3">
                  <p className="mb-2 text-xs font-semibold uppercase text-neutral-400">{suf}</p>
                  <Label>Title</Label>
                  <Input
                    value={f[`title${suf}` as keyof typeof f] as string}
                    onChange={(e) => setF({ ...f, [`title${suf}`]: e.target.value })}
                  />
                  <Label className="mt-2">Body</Label>
                  <textarea
                    className="h-24 w-full rounded-md border p-2 text-sm"
                    value={f[`body${suf}` as keyof typeof f] as string}
                    onChange={(e) => setF({ ...f, [`body${suf}`]: e.target.value })}
                  />
                </div>
              ))}
              <div className="flex justify-end">
                <Button type="submit" disabled={create.isPending}>Publish</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {posts.data?.map((p) => {
          const fr = p.translations.find((x) => x.locale === "FR") ?? p.translations[0];
          return (
            <Card key={p.id}>
              <CardContent className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{fr?.title ?? p.slug}</p>
                  <p className="text-xs text-neutral-400">
                    {p.status} · {p.league?.name ?? "Federation"}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {posts.data?.length === 0 && <p className="text-neutral-400">No posts yet.</p>}
      </div>
    </div>
  );
}
