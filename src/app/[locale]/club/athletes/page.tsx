"use client";

import { Fragment, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AthleteForm } from "@/components/athlete-form";
import { AthleteStatusBadge } from "@/components/status-badges";
import { ClubStatusBanner } from "@/components/club-status-banner";
import { LicenceQrButton } from "@/components/licence-qr";
import { beltLabelFor } from "@/config/grading";
import { SportdataSearch } from "@/components/sportdata-search";
import { AthleteSportdataResults } from "@/components/sportdata-results";

/**
 * Club athletes: each athlete's status for the active season, licence requests
 * (per athlete or all at once), registration with the transfer check, and ID
 * cards. Adding athletes and requesting licences need an APPROVED club.
 */
export default function ClubAthletesPage() {
  const [showForm, setShowForm] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [openResults, setOpenResults] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const q = trpc.club.overview.useQuery();
  const refresh = () => utils.club.overview.invalidate();

  const requestLicenses = trpc.club.requestLicenses.useMutation({
    onSuccess: ({ requested }) => {
      toast.success(`${requested} licence request(s) sent to the federation`);
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const issueCard = trpc.idCards.issue.useMutation({
    onSuccess: (card) => {
      toast.success(`Card ${card.cardNo} issued`);
      window.open(`/api/id-cards/${card.id}`, "_blank");
    },
    onError: (e) => toast.error(e.message),
  });

  if (q.isLoading) return <p className="text-neutral-400">Loading…</p>;
  if (!q.data)
    return (
      <p className="text-frmjj-red">{q.error?.message ?? "Club not found."}</p>
    );
  const { club, season, clubStatus, suspensionNote, athletes } = q.data;
  const approved = clubStatus === "APPROVED";
  const needsRequest = athletes.filter((a) => !a.hasSeasonLicense);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-frmjj-greenink">
          My athletes
        </h1>
        <div className="flex flex-wrap gap-2">
          {approved && needsRequest.length > 0 && (
            <Button
              variant="outline"
              disabled={requestLicenses.isPending}
              onClick={() =>
                requestLicenses.mutate({
                  athleteIds: needsRequest.map((a) => a.id),
                })
              }
            >
              Request licences for all ({needsRequest.length})
            </Button>
          )}
          {approved && (
            <>
              <Button variant="outline" asChild>
                <Link href="/club/athletes/import">Bulk import</Link>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowSearch((v) => !v);
                  setShowForm(false);
                }}
              >
                {showSearch ? "Close search" : "Find on Sportdata"}
              </Button>
              <Button
                onClick={() => {
                  setShowForm((v) => !v);
                  setShowSearch(false);
                }}
              >
                {showForm ? "Close" : "Register athlete"}
              </Button>
            </>
          )}
        </div>
      </div>

      {!approved && (
        <ClubStatusBanner
          status={clubStatus}
          seasonName={season?.name}
          note={suspensionNote}
        />
      )}

      {showSearch && approved && (
        <Card>
          <CardContent>
            <SportdataSearch clubId={club.id} onAdded={refresh} />
          </CardContent>
        </Card>
      )}

      {showForm && approved && (
        <Card>
          <CardContent>
            <AthleteForm
              clubId={club.id}
              checkTransfers
              onCancel={() => setShowForm(false)}
              onCreated={() => {
                setShowForm(false);
                refresh();
              }}
            />
          </CardContent>
        </Card>
      )}

      <div className="surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b bg-sand/60 text-left text-neutral-500">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Belt</th>
              <th className="px-4 py-2">Licence</th>
              <th className="px-4 py-2">
                Status {season ? `(${season.name})` : ""}
              </th>
              <th className="px-4 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {athletes.map((a) => (
              <Fragment key={a.id}>
                <tr className="border-b last:border-0">
                  <td className="px-4 py-2 font-medium text-frmjj-greenink">
                    {a.firstName} {a.lastName}
                    {a.fromSportdata && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenResults(openResults === a.id ? null : a.id)
                        }
                        className="ms-2 rounded-full border border-frmjj-gold/50 px-2 py-0.5 text-[11px] font-medium text-[#8a6a1f] hover:bg-frmjj-gold/10"
                        title="International results on Sportdata"
                      >
                        Sportdata {openResults === a.id ? "▴" : "▾"}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-2 text-neutral-600">
                    {beltLabelFor(a.gradingSystem, a.currentBelt)}
                  </td>
                  <td className="px-4 py-2 text-neutral-500">
                    {a.licenseNo ?? "—"}
                  </td>
                  <td className="px-4 py-2">
                    <AthleteStatusBadge
                      status={a.status}
                      requested={a.licenseRequested}
                    />
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-2">
                      {approved && !a.hasSeasonLicense && (
                        <Button
                          size="sm"
                          disabled={requestLicenses.isPending}
                          onClick={() =>
                            requestLicenses.mutate({ athleteIds: [a.id] })
                          }
                        >
                          Request licence
                        </Button>
                      )}
                      <LicenceQrButton
                        athleteId={a.id}
                        name={`${a.firstName} ${a.lastName}`}
                        disabled={!a.licenseNo}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={issueCard.isPending || a.status !== "ACTIVE"}
                        title={
                          a.status !== "ACTIVE"
                            ? "ID cards are only issued to active athletes"
                            : undefined
                        }
                        onClick={() => issueCard.mutate({ athleteId: a.id })}
                      >
                        Issue ID card
                      </Button>
                    </div>
                  </td>
                </tr>
                {openResults === a.id && (
                  <tr className="border-b bg-sand/40">
                    <td colSpan={5} className="px-4 py-3">
                      <AthleteSportdataResults athleteId={a.id} title={false} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {athletes.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-neutral-400"
                >
                  No athletes yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
